const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { execFileSync } = require("child_process");

const ROOT_DIR = path.resolve(__dirname, "..");
const STAGE_DIR = path.join(ROOT_DIR, ".zxp-stage");
const CERTS_DIR = path.join(ROOT_DIR, "certs");
const DIST_DIR = path.join(ROOT_DIR, "dist");

const PKG = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8"));
const VERSION = PKG.version || "1.2.5";

const CERT_FILE = process.env.ZXP_CERT_PATH || path.join(CERTS_DIR, "applefx-cert.p12");
const CERT_PASS = process.env.ZXP_CERT_PASSWORD || "applefx-zxp-2026";

/* ---------- Pure Node PNG Icon Generator (32x32 RGBA) ---------- */
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function generateBadgePng(isDarkTheme) {
  const W = 32, H = 32;
  const raw = Buffer.alloc(H * (1 + W * 4));

  for (let y = 0; y < H; y++) {
    const rowOff = y * (1 + W * 4);
    raw[rowOff] = 0; // filter: None
    for (let x = 0; x < W; x++) {
      const px = rowOff + 1 + x * 4;
      // Rounded square SDF (center 15.5, 15.5, half-size 12, radius 6)
      const dx = Math.max(0, Math.abs(x - 15.5) - 6.5);
      const dy = Math.max(0, Math.abs(y - 15.5) - 6.5);
      const dist = Math.sqrt(dx * dx + dy * dy) - 6.0;

      if (dist > 0.8) {
        raw[px] = 0; raw[px + 1] = 0; raw[px + 2] = 0; raw[px + 3] = 0;
      } else {
        const edgeAlpha = dist < -0.5 ? 1 : Math.max(0, Math.min(1, 0.5 - dist / 1.3));
        // Inner stylized wave/sparkle dot highlight
        const cx = (x - 15.5) / 8.5;
        const waveY = Math.sin(cx * 2.6) * 3.5;
        const dLine = Math.abs((y - 15.5) - waveY);
        const isGlyph = Math.abs(x - 15.5) < 8.5 && dLine < 1.7;

        if (isGlyph) {
          raw[px] = 255;
          raw[px + 1] = 255;
          raw[px + 2] = 255;
          raw[px + 3] = Math.round(edgeAlpha * 255);
        } else if (isDarkTheme) {
          // Apple Blue gradient badge (#0a84ff -> #0066db)
          const t = y / H;
          raw[px] = Math.round(10 * (1 - t));
          raw[px + 1] = Math.round(132 - 30 * t);
          raw[px + 2] = Math.round(255 - 35 * t);
          raw[px + 3] = Math.round(edgeAlpha * 255);
        } else {
          raw[px] = 28;
          raw[px + 1] = 118;
          raw[px + 2] = 242;
          raw[px + 3] = Math.round(edgeAlpha * 255);
        }
      }
    }
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function ensureIcons() {
  const iconsDir = path.join(ROOT_DIR, "ui", "icons");
  fs.mkdirSync(iconsDir, { recursive: true });
  const darkIcon = path.join(iconsDir, "icon-dark.png");
  const lightIcon = path.join(iconsDir, "icon-light.png");
  if (!fs.existsSync(darkIcon)) {
    fs.writeFileSync(darkIcon, generateBadgePng(true));
  }
  if (!fs.existsSync(lightIcon)) {
    fs.writeFileSync(lightIcon, generateBadgePng(false));
  }
}

/* ---------- ZXPSignCmd Resolution ---------- */
function getZXPSignBinary() {
  let binPath = "";
  try {
    const zxpProvider = require("zxp-provider");
    binPath = String(zxpProvider()).replace(/^"|"$/g, "");
  } catch (err) {
    throw new Error("zxp-sign-cmd / zxp-provider is not installed. Run `npm install` first.");
  }

  if (!fs.existsSync(binPath)) {
    throw new Error(`ZXPSignCmd binary not found at: ${binPath}`);
  }

  if (process.platform !== "win32") {
    try {
      fs.chmodSync(binPath, 0o755);
    } catch (e) {}
  }
  return binPath;
}

/* ---------- Clean Copy Without Hidden OS Files ---------- */
function copyCleanRecursive(src, dest) {
  const base = path.basename(src);
  if (base === ".DS_Store" || base === "Thumbs.db" || base === "__MACOSX" || base.startsWith("._")) {
    return;
  }
  const stat = fs.lstatSync(src);
  if (stat.isSymbolicLink()) {
    // Avoid symlinks inside ZXP packages per Adobe packaging rules
    return;
  }
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyCleanRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function ensureCertificate(zxpBin) {
  if (fs.existsSync(CERT_FILE)) return;
  fs.mkdirSync(path.dirname(CERT_FILE), { recursive: true });
  console.log("🔐 Generating RSA-2048 X.509 certificate (valid 2023–2036 for Windows/Mac clock safety)...");

  // Try OpenSSL first so NotBefore is backdated to 2023-01-01 (prevents clock-skew errors on Windows/Mac)
  const tmpCaDir = fs.mkdtempSync(path.join(os.tmpdir(), "afx-ca-"));
  try {
    const keyPath = path.join(tmpCaDir, "key.pem");
    const csrPath = path.join(tmpCaDir, "req.csr");
    const crtPath = path.join(tmpCaDir, "cert.pem");
    const cnfPath = path.join(tmpCaDir, "ca.cnf");
    fs.mkdirSync(path.join(tmpCaDir, "newcerts"), { recursive: true });
    fs.writeFileSync(path.join(tmpCaDir, "index.txt"), "");
    fs.writeFileSync(path.join(tmpCaDir, "serial"), "01\n");
    fs.writeFileSync(
      cnfPath,
      [
        "[ ca ]",
        "default_ca = CA_default",
        "[ CA_default ]",
        `dir = ${tmpCaDir.replace(/\\/g, "/")}`,
        "database = $dir/index.txt",
        "new_certs_dir = $dir/newcerts",
        "serial = $dir/serial",
        "default_md = sha256",
        "policy = policy_any",
        "x509_extensions = v3_ext",
        "[ policy_any ]",
        "countryName = optional",
        "stateOrProvinceName = optional",
        "organizationName = optional",
        "commonName = supplied",
        "[ req ]",
        "distinguished_name = req_dn",
        "prompt = no",
        "[ req_dn ]",
        "C = US",
        "ST = CA",
        "O = AppleFX Studio",
        "CN = AppleFX",
        "[ v3_ext ]",
        "basicConstraints = CA:FALSE",
        "keyUsage = digitalSignature",
        "extendedKeyUsage = codeSigning"
      ].join("\n")
    );

    execFileSync("openssl", ["genrsa", "-out", keyPath, "2048"], { stdio: "pipe" });
    execFileSync("openssl", ["req", "-new", "-key", keyPath, "-out", csrPath, "-config", cnfPath], { stdio: "pipe" });
    execFileSync(
      "openssl",
      [
        "ca", "-batch", "-selfsign", "-config", cnfPath,
        "-keyfile", keyPath, "-in", csrPath, "-out", crtPath,
        "-startdate", "230101000000Z", "-enddate", "360101000000Z"
      ],
      { stdio: "pipe" }
    );
    execFileSync(
      "openssl",
      ["pkcs12", "-export", "-inkey", keyPath, "-in", crtPath, "-out", CERT_FILE, "-passout", `pass:${CERT_PASS}`, "-name", "AppleFX"],
      { stdio: "pipe" }
    );
    console.log(`✅ RSA-2048 Certificate created (valid 2023–2036): ${CERT_FILE}`);
    return;
  } catch (openSslErr) {
    // Fallback to ZXPSignCmd built-in selfSignedCert if OpenSSL is not installed (e.g. Windows without OpenSSL)
  } finally {
    fs.rmSync(tmpCaDir, { recursive: true, force: true });
  }

  execFileSync(
    zxpBin,
    [
      "-selfSignedCert",
      "US",
      "CA",
      "AppleFX Studio",
      "AppleFX",
      CERT_PASS,
      CERT_FILE,
      "-validityDays",
      "3650"
    ],
    { stdio: "pipe" }
  );
  console.log(`✅ Certificate created: ${CERT_FILE}`);
}

function signStageToZXP(zxpBin, stageDir, outZxp) {
  if (fs.existsSync(outZxp)) {
    fs.unlinkSync(outZxp);
  }
  const tsaIdx = process.argv.indexOf("--tsa");
  const tsaUrl = tsaIdx !== -1 && process.argv[tsaIdx + 1] ? process.argv[tsaIdx + 1] : "";

  if (tsaUrl) {
    execFileSync(
      zxpBin,
      ["-sign", stageDir, outZxp, CERT_FILE, CERT_PASS, "-tsa", tsaUrl],
      { stdio: "pipe", timeout: 10000 }
    );
    console.log(`🕒 Timestamped via TSA (${tsaUrl}).`);
  } else {
    execFileSync(
      zxpBin,
      ["-sign", stageDir, outZxp, CERT_FILE, CERT_PASS],
      { stdio: "pipe" }
    );
  }
}

function verifyZXP(zxpBin, zxpFile) {
  const out = execFileSync(
    zxpBin,
    ["-verify", zxpFile, "-skipOnlineRevocationChecks"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  );
  if (!out.toLowerCase().includes("verified successfully")) {
    throw new Error(`Signature verification unexpected output: ${out}`);
  }
  return out.trim();
}

function main() {
  ensureIcons();
  const zxpBin = getZXPSignBinary();
  ensureCertificate(zxpBin);

  // Prepare clean staging folder
  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  fs.mkdirSync(STAGE_DIR, { recursive: true });

  try {
    for (const dirName of ["CSXS", "ui", "host"]) {
      const src = path.join(ROOT_DIR, dirName);
      if (!fs.existsSync(src)) {
        throw new Error(`Missing required extension folder: ${src}`);
      }
      copyCleanRecursive(src, path.join(STAGE_DIR, dirName));
    }

    fs.mkdirSync(DIST_DIR, { recursive: true });
    const mainZxp = path.join(DIST_DIR, "AppleFX.zxp");
    const versionedZxp = path.join(DIST_DIR, `AppleFX-${VERSION}.zxp`);
    const rootZxp = path.join(ROOT_DIR, "AppleFX.zxp");

    console.log("📦 Packaging & signing AppleFX ZXP bundle...");
    signStageToZXP(zxpBin, STAGE_DIR, mainZxp);

    const verifyMsg = verifyZXP(zxpBin, mainZxp);
    fs.copyFileSync(mainZxp, versionedZxp);
    fs.copyFileSync(mainZxp, rootZxp);

    const sizeKB = (fs.statSync(mainZxp).size / 1024).toFixed(1);
    console.log(`✅ ${verifyMsg}`);
    console.log(`🎉 ZXP Ready for ZXPInstaller (${sizeKB} KB):`);
    console.log(`   1) ${rootZxp}`);
    console.log(`   2) ${mainZxp}`);
    console.log(`   3) ${versionedZxp}`);
  } finally {
    fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  }
}

main();
