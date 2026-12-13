const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");

const ROOT_DIR = path.resolve(__dirname, "..");
const EXT_ID = "com.applefx.panel";

function parseArgs(argv) {
  let cepDest = process.env.CEP_EXTENSIONS_DIR || "";
  let aeDest = process.env.AE_SCRIPTS_DIR || "";
  let skipDebugFlag = false;

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--cep-dest" && argv[i + 1]) {
      cepDest = argv[++i];
    } else if ((argv[i] === "--ae-dest" || argv[i] === "--dest") && argv[i + 1]) {
      aeDest = argv[++i];
    } else if (argv[i] === "--no-debug-mode") {
      skipDebugFlag = true;
    }
  }
  return { cepDest, aeDest, skipDebugFlag };
}

function getDefaultCEPDir() {
  if (process.platform === "win32") {
    const appData = process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
    return path.join(appData, "Adobe", "CEP", "extensions", EXT_ID);
  }
  return path.join(os.homedir(), "Library", "Application Support", "Adobe", "CEP", "extensions", EXT_ID);
}

function findAfterEffectsPanelsDirs() {
  const dirs = [];
  if (process.platform === "darwin") {
    const root = "/Applications";
    if (fs.existsSync(root)) {
      const entries = fs.readdirSync(root, { withFileTypes: true })
        .filter((e) => e.isDirectory() && e.name.startsWith("Adobe After Effects"))
        .map((e) => e.name)
        .sort()
        .reverse();
      for (const folder of entries) {
        const scriptsRoot = path.join(root, folder, "Scripts");
        if (fs.existsSync(scriptsRoot)) {
          dirs.push(path.join(scriptsRoot, "ScriptUI Panels"));
        }
      }
    }
  } else if (process.platform === "win32") {
    const root = "C:\\Program Files\\Adobe";
    if (fs.existsSync(root)) {
      const entries = fs.readdirSync(root, { withFileTypes: true })
        .filter((e) => e.isDirectory() && e.name.startsWith("Adobe After Effects"))
        .map((e) => e.name)
        .sort()
        .reverse();
      for (const folder of entries) {
        const scriptsRoot = path.join(root, folder, "Support Files", "Scripts");
        if (fs.existsSync(scriptsRoot)) {
          dirs.push(path.join(scriptsRoot, "ScriptUI Panels"));
        }
      }
    }
  }
  return dirs;
}

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function enableCEPPlayerDebugMode() {
  const versions = ["9", "10", "11", "12"];
  for (const v of versions) {
    try {
      if (process.platform === "darwin") {
        execSync(`defaults write com.adobe.CSXS.${v} PlayerDebugMode 1`, { stdio: "ignore" });
      } else if (process.platform === "win32") {
        execSync(`reg add HKCU\\Software\\Adobe\\CSXS.${v} /v PlayerDebugMode /t REG_SZ /d 1 /f`, { stdio: "ignore" });
      }
    } catch (e) {
      // Ignore if specific CSXS plist/key is restricted
    }
  }
}

function main() {
  const { cepDest, aeDest, skipDebugFlag } = parseArgs(process.argv.slice(2));

  // 1. Deploy CEP Extension Bundle (Window > Extensions > AppleFX)
  const targetCepDir = cepDest || getDefaultCEPDir();
  fs.mkdirSync(targetCepDir, { recursive: true });

  const bundleItems = ["CSXS", "ui", "host", ".debug"];
  for (const rel of bundleItems) {
    const srcPath = path.join(ROOT_DIR, rel);
    if (fs.existsSync(srcPath)) {
      copyRecursive(srcPath, path.join(targetCepDir, rel));
    }
  }
  console.log(`✅ CEP Extension deployed: ${targetCepDir}`);
  console.log(`   (Open in After Effects via: Window > Extensions > AppleFX)`);

  if (!skipDebugFlag && !cepDest) {
    enableCEPPlayerDebugMode();
    console.log(`✅ Enabled Adobe CEP PlayerDebugMode (CSXS 9–12) for unsigned development panel.`);
  }

  // 2. Deploy ScriptUI Fallback Panel (Window > MyAEScript.jsx) if AE is found or --ae-dest passed
  const panelDirs = aeDest ? [aeDest] : findAfterEffectsPanelsDirs();
  if (panelDirs.length > 0) {
    for (const pDir of panelDirs) {
      try {
        fs.mkdirSync(pDir, { recursive: true });
        fs.copyFileSync(path.join(ROOT_DIR, "src", "MyAEScript.jsx"), path.join(pDir, "MyAEScript.jsx"));
        fs.copyFileSync(path.join(ROOT_DIR, "host", "AppleFX.jsx"), path.join(pDir, "AppleFX.jsx"));
        console.log(`✅ ScriptUI Panel deployed: ${path.join(pDir, "MyAEScript.jsx")}`);
      } catch (err) {
        console.warn(`⚠️ Could not copy to ${pDir}: ${err.message}`);
      }
    }
  } else {
    console.log(`ℹ️ No Adobe After Effects folder detected in standard Applications directory yet.`);
    console.log(`   CEP extension is already installed and ready as soon as After Effects opens.`);
  }
}

main();
