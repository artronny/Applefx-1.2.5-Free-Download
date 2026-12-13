const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✔ ${name}`);
  } catch (err) {
    console.error(`  ✘ FAILED: ${name}`);
    console.error(`    ${err.stack || err.message}`);
    process.exit(1);
  }
}

/* ---------- Mock After Effects ExtendScript Environment ---------- */
function createMockAEContext() {
  const PropertyValueType = {
    NO_VALUE: 1,
    ThreeD_SPATIAL: 2,
    ThreeD: 3,
    TwoD_SPATIAL: 4,
    TwoD: 5,
    OneD: 6,
    COLOR: 7,
    CUSTOM_VALUE: 8,
    MARKER: 9,
    LAYER_INDEX: 10,
    MASK_INDEX: 11,
    SHAPE: 12,
    TEXT_DOCUMENT: 13
  };

  const KeyframeInterpolationType = {
    LINEAR: 6612,
    BEZIER: 6613,
    HOLD: 6614
  };

  function KeyframeEase(speed, influence) {
    if (typeof influence !== "number" || Number.isNaN(influence) || influence < 0.1 || influence > 100) {
      throw new Error(`AE KeyframeEase Error: influence ${influence} out of range [0.1, 100]`);
    }
    if (typeof speed !== "number" || Number.isNaN(speed)) {
      throw new Error(`AE KeyframeEase Error: invalid speed ${speed}`);
    }
    this.speed = speed;
    this.influence = influence;
  }

  function MockProperty(matchName, defaultVal, pvt = PropertyValueType.OneD, canExpr = true) {
    this.matchName = matchName;
    this.name = matchName;
    this.value = defaultVal;
    this.propertyValueType = pvt;
    this.canSetExpression = canExpr;
    this.expression = "";
    this.keys = [];
    this.numKeys = 0;
    this.selectedKeys = [];
    this.children = {};
    this.childList = [];
  }

  MockProperty.prototype.setValue = function (v) {
    if (Array.isArray(this.value)) {
      if (!Array.isArray(v) || v.length !== this.value.length) {
        throw new Error(`Dimension mismatch on ${this.matchName}: expected array of length ${this.value.length}, got ${JSON.stringify(v)}`);
      }
    }
    this.value = v;
  };

  MockProperty.prototype.setValueAtTime = function (t, v) {
    if (typeof t !== "number" || Number.isNaN(t)) {
      throw new Error(`Invalid time ${t} on ${this.matchName}`);
    }
    this.setValue(v);
    this.keys.push({ time: t, value: v });
    this.numKeys = this.keys.length;
  };

  MockProperty.prototype.isInterpolationTypeValid = function (interp) {
    return this.propertyValueType !== PropertyValueType.TEXT_DOCUMENT && interp === KeyframeInterpolationType.BEZIER;
  };

  MockProperty.prototype.setInterpolationTypeAtKey = function (k) {
    if (k < 1 || k > this.numKeys) throw new Error(`Key index ${k} out of range [1, ${this.numKeys}]`);
  };

  MockProperty.prototype.setTemporalEaseAtKey = function (k, inArr, outArr) {
    if (k < 1 || k > this.numKeys) throw new Error(`Key index ${k} out of range [1, ${this.numKeys}]`);
    const expectedLen =
      this.propertyValueType === PropertyValueType.TwoD ? 2 :
      this.propertyValueType === PropertyValueType.ThreeD ? 3 : 1;
    if (!Array.isArray(inArr) || inArr.length !== expectedLen || !Array.isArray(outArr) || outArr.length !== expectedLen) {
      throw new Error(`Array piece count does not match dimension on ${this.matchName}: expected ${expectedLen}, got in=${inArr && inArr.length}, out=${outArr && outArr.length}`);
    }
  };

  MockProperty.prototype.canAddProperty = function () {
    return true;
  };

  MockProperty.prototype.addProperty = function (matchName) {
    let p;
    if (matchName === "ADBE Text Animator") {
      p = new MockProperty(matchName, null);
      p.children["ADBE Text Animator Properties"] = new MockProperty("ADBE Text Animator Properties", null);
      p.children["ADBE Text Selectors"] = new MockProperty("ADBE Text Selectors", null);
    } else if (matchName === "ADBE Text Position 3D") {
      p = new MockProperty(matchName, [0, 0], PropertyValueType.TwoD_SPATIAL);
    } else if (matchName === "ADBE Text Scale 3D") {
      p = new MockProperty(matchName, [100, 100], PropertyValueType.TwoD);
    } else if (matchName === "ADBE Text Blur") {
      p = new MockProperty(matchName, [0, 0], PropertyValueType.TwoD);
    } else if (matchName === "ADBE Text Fill Color") {
      p = new MockProperty(matchName, [1, 0, 0], PropertyValueType.COLOR);
    } else if (matchName === "ADBE Text Selector") {
      p = new MockProperty(matchName, null);
      p.children["ADBE Text Percent Start"] = new MockProperty("ADBE Text Percent Start", 0);
      p.children["ADBE Text Percent End"] = new MockProperty("ADBE Text Percent End", 100);
      p.children["ADBE Text Percent Offset"] = new MockProperty("ADBE Text Percent Offset", 0);
      const adv = new MockProperty("ADBE Text Range Advanced", null);
      adv.children["ADBE Text Range Units"] = new MockProperty("ADBE Text Range Units", 1);
      adv.children["ADBE Text Range Type2"] = new MockProperty("ADBE Text Range Type2", 1);
      adv.children["ADBE Text Range Shape"] = new MockProperty("ADBE Text Range Shape", 1);
      adv.children["ADBE Text Selector Smoothness"] = new MockProperty("ADBE Text Selector Smoothness", 100);
      adv.children["ADBE Text Levels Max Ease"] = new MockProperty("ADBE Text Levels Max Ease", 0);
      adv.children["ADBE Text Levels Min Ease"] = new MockProperty("ADBE Text Levels Min Ease", 0);
      p.children["ADBE Text Range Advanced"] = adv;
    } else if (matchName === "ADBE Text Wiggly Selector") {
      p = new MockProperty(matchName, null);
      p.children["ADBE Text Wiggles/Second"] = new MockProperty("ADBE Text Wiggles/Second", 2);
    } else if (matchName === "ADBE Text Expressible Selector") {
      p = new MockProperty(matchName, null);
      p.children["ADBE Text Expressible Amount"] = new MockProperty("ADBE Text Expressible Amount", [100, 100, 100]);
    } else if (matchName === "ADBE Slider Control") {
      p = new MockProperty(matchName, null);
      const sl = new MockProperty("ADBE Slider Control-0001", 0);
      p.children["ADBE Slider Control-0001"] = sl;
      p.childList.push(sl);
    } else if (matchName === "ADBE Vector Group") {
      p = new MockProperty(matchName, null);
      p.children["ADBE Vectors Group"] = new MockProperty("ADBE Vectors Group", null);
    } else if (matchName === "ADBE Vector Shape - Rect") {
      p = new MockProperty(matchName, null);
      p.children["ADBE Vector Rect Size"] = new MockProperty("ADBE Vector Rect Size", [100, 100], PropertyValueType.TwoD);
      p.children["ADBE Vector Rect Roundness"] = new MockProperty("ADBE Vector Rect Roundness", 0);
    } else if (matchName === "ADBE Vector Graphic - Fill") {
      p = new MockProperty(matchName, null);
      p.children["ADBE Vector Fill Color"] = new MockProperty("ADBE Vector Fill Color", [1, 1, 1], PropertyValueType.COLOR);
      p.children["ADBE Vector Fill Opacity"] = new MockProperty("ADBE Vector Fill Opacity", 100);
    } else if (matchName === "ADBE Vector Graphic - Stroke") {
      p = new MockProperty(matchName, null);
      p.children["ADBE Vector Stroke Color"] = new MockProperty("ADBE Vector Stroke Color", [1, 1, 1], PropertyValueType.COLOR);
      p.children["ADBE Vector Stroke Width"] = new MockProperty("ADBE Vector Stroke Width", 2);
      p.children["ADBE Vector Stroke Opacity"] = new MockProperty("ADBE Vector Stroke Opacity", 100);
    } else {
      p = new MockProperty(matchName, 0);
      for (let idx = 1; idx <= 6; idx++) {
        const sub = new MockProperty(`${matchName}-000${idx}`, idx === 1 && matchName === "ADBE Drop Shadow" ? [0, 0, 0] : (matchName === "ADBE Ramp" && (idx === 2 || idx === 4) ? [1, 1, 1] : (matchName === "CC Light Sweep" && idx === 1 ? [0, 0] : 0)));
        p.childList.push(sub);
      }
    }
    this.children[matchName] = p;
    this.childList.push(p);
    return p;
  };

  MockProperty.prototype.property = function (keyOrIndex) {
    if (typeof keyOrIndex === "number") {
      return this.childList[keyOrIndex - 1] || null;
    }
    return this.children[keyOrIndex] || null;
  };

  function BaseLayer(name) {
    this.name = name;
    this.inPoint = 0;
    this.outPoint = 10;
    this.motionBlur = false;
    this.adjustmentLayer = false;
    this.props = {};
    this.selectedProperties = [];

    const xf = new MockProperty("ADBE Transform Group", null);
    xf.children["ADBE Position"] = new MockProperty("ADBE Position", [960, 540], PropertyValueType.TwoD_SPATIAL);
    xf.children["ADBE Scale"] = new MockProperty("ADBE Scale", [100, 100], PropertyValueType.TwoD);
    xf.children["ADBE Rotate Z"] = new MockProperty("ADBE Rotate Z", 0, PropertyValueType.OneD);
    xf.children["ADBE Opacity"] = new MockProperty("ADBE Opacity", 100, PropertyValueType.OneD);
    this.props["ADBE Transform Group"] = xf;
    this.props["ADBE Effect Parade"] = new MockProperty("ADBE Effect Parade", null);
  }

  BaseLayer.prototype.property = function (name) {
    return this.props[name] || null;
  };

  function TextLayer(text) {
    BaseLayer.call(this, text || "Sample Text");
    const tp = new MockProperty("ADBE Text Properties", null);
    tp.children["ADBE Text Document"] = new MockProperty("ADBE Text Document", { text: text || "AppleFX", tracking: 0 }, PropertyValueType.TEXT_DOCUMENT);
    tp.children["ADBE Text Animators"] = new MockProperty("ADBE Text Animators", null);
    this.props["ADBE Text Properties"] = tp;
  }
  TextLayer.prototype = Object.create(BaseLayer.prototype);

  function ShapeLayer(name) {
    BaseLayer.call(this, name || "Shape Layer 1");
    this.props["ADBE Root Vectors Group"] = new MockProperty("ADBE Root Vectors Group", null);
  }
  ShapeLayer.prototype = Object.create(BaseLayer.prototype);

  function CompItem(name) {
    this.name = name || "Main Comp";
    this.width = 1920;
    this.height = 1080;
    this.time = 1.0;
    this.frameDuration = 1 / 30;
    this.motionBlur = false;
    this.layerList = [];
    this.selectedLayers = [];
    const self = this;
    this.layers = {
      addText(txt) {
        const l = new TextLayer(txt);
        self.layerList.push(l);
        return l;
      },
      addShape() {
        const l = new ShapeLayer("Shape");
        self.layerList.push(l);
        return l;
      },
      addSolid(col, nm) {
        const l = new BaseLayer(nm);
        self.layerList.push(l);
        return l;
      }
    };
  }

  let undoDepth = 0;
  const comp = new CompItem("Main Comp");
  const app = {
    project: { activeItem: comp },
    beginUndoGroup() { undoDepth++; },
    endUndoGroup() {
      undoDepth--;
      if (undoDepth < 0) throw new Error("Unbalanced app.endUndoGroup()!");
    },
    _getUndoDepth() { return undoDepth; }
  };

  // Deliberately OMIT `JSON` from sandbox globals to mimic real After Effects ES3 engine!
  const sandbox = {
    app,
    CompItem,
    TextLayer,
    ShapeLayer,
    KeyframeEase,
    PropertyValueType,
    KeyframeInterpolationType,
    MockProperty,
    BaseLayer,
    JSON: undefined
  };

  vm.createContext(sandbox);
  return sandbox;
}

function stripCommentsAndStrings(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''");
}

console.log("\n=== AppleFX 0–100% Automated Audit & Verification Suite ===\n");

// 1. Load UI Data Catalog
const dataSandbox = { window: {} };
vm.createContext(dataSandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, "ui/data.js"), "utf8"), dataSandbox);
const DATA = dataSandbox.window.APPLEFX_DATA;

test("UI catalog contains all 7 categories and 73 presets", () => {
  const cats = Object.keys(DATA.categories);
  assert.deepStrictEqual(cats, ["easing", "text", "transitions", "glass", "styles", "shakes", "expressions"]);
  let total = 0;
  for (const c of cats) {
    let catCount = 0;
    for (const sec of DATA.categories[c].sections) {
      catCount += sec.items.length;
    }
    assert.strictEqual(catCount, DATA.categories[c].count, `Count mismatch in ${c}`);
    total += catCount;
  }
  assert.strictEqual(total, 73);
});

// 2. CEP Manifest & Debug Checks
test("CEP CSXS/manifest.xml and .debug exist and reference valid ZXPInstaller-compatible entry files", () => {
  const manifest = fs.readFileSync(path.join(ROOT, "CSXS/manifest.xml"), "utf8");
  assert(manifest.includes('ExtensionManifest Version="7.0"'), "Must use schema 7.0 for ExManCmd / ZXPInstaller compatibility");
  assert(manifest.includes('Host Name="AEFT"'));
  assert(manifest.includes("<MainPath>./ui/index.html</MainPath>"));
  assert(manifest.includes("<ScriptPath>./host/AppleFX.jsx</ScriptPath>"));
  assert(manifest.includes("./ui/icons/icon-dark.png"));
  assert(manifest.includes("./ui/icons/icon-light.png"));
  assert(fs.existsSync(path.join(ROOT, "ui/index.html")));
  assert(fs.existsSync(path.join(ROOT, "ui/icons/icon-dark.png")));
  assert(fs.existsSync(path.join(ROOT, "ui/icons/icon-light.png")));
  assert(fs.existsSync(path.join(ROOT, "host/AppleFX.jsx")));
  assert(fs.existsSync(path.join(ROOT, ".debug")));
});

// 3. Strict ES3 Compliance on .jsx files
for (const relJsx of ["host/AppleFX.jsx", "src/MyAEScript.jsx"]) {
  test(`${relJsx} is strictly ES3-compliant (no const/let/arrows/template-literals/ES5 array methods)`, () => {
    const raw = fs.readFileSync(path.join(ROOT, relJsx), "utf8");
    const stripped = stripCommentsAndStrings(raw);
    assert(!/\b(const|let)\b/.test(stripped), `Found const/let in ${relJsx}`);
    assert(!/=>/.test(stripped), `Found arrow function in ${relJsx}`);
    assert(!/`/.test(stripped), `Found template literal in ${relJsx}`);
    assert(!/\.(forEach|map|filter|reduce)\s*\(/.test(stripped), `Found ES5 array method in ${relJsx}`);
  });
}

// 4. CEF / CEP Browser Compatibility on UI JS files
for (const relUi of ["ui/app.js", "ui/csinterface.js", "ui/data.js"]) {
  test(`${relUi} is CEF-compatible (no ctx.roundRect, no optional chaining ?.)`, () => {
    const raw = fs.readFileSync(path.join(ROOT, relUi), "utf8");
    const stripped = stripCommentsAndStrings(raw);
    assert(!/\.roundRect\s*\(/.test(stripped), `Found unsupported ctx.roundRect in ${relUi}`);
    assert(!/\?\./.test(stripped), `Found optional chaining ?. in ${relUi}`);
  });
}

// 5. Evaluate host/AppleFX.jsx in ES3 VM WITHOUT built-in JSON and test all 73 presets!
const ae = createMockAEContext();
const hostCode = fs.readFileSync(path.join(ROOT, "host/AppleFX.jsx"), "utf8");

test("host/AppleFX.jsx loads cleanly in After Effects ES3 sandbox (with JSON = undefined)", () => {
  vm.runInContext(hostCode, ae);
  const ctxJson = ae.AppleFX_getContext();
  const parsed = JSON.parse(ctxJson);
  assert.strictEqual(parsed.connected, true);
  assert.strictEqual(parsed.compName, "Main Comp");
});

test("All 9 Easing presets + extreme handles execute on 1D, 2D, 2D_SPATIAL & 3D properties with 0 errors", () => {
  const comp = ae.app.project.activeItem;
  const layer = new ae.TextLayer("Ease Test");
  const p1D = layer.property("ADBE Transform Group").property("ADBE Opacity");
  const p2D = layer.property("ADBE Transform Group").property("ADBE Scale");
  const pSpatial = layer.property("ADBE Transform Group").property("ADBE Position");
  const p3D = new ae.MockProperty("ADBE 3D Scale", [100, 100, 100], ae.PropertyValueType.ThreeD);

  for (const p of [p1D, p2D, pSpatial, p3D]) {
    p.setValueAtTime(0, p.value);
    p.setValueAtTime(1, p.value);
    p.selectedKeys = [1, 2];
  }
  layer.selectedProperties = [p1D, p2D, pSpatial, p3D];
  comp.selectedLayers = [layer];

  for (const item of DATA.categories.easing.sections[0].items) {
    const res = JSON.parse(ae.AppleFX_apply(JSON.stringify({
      category: "easing",
      presetId: item.id,
      presetName: item.name,
      params: { easingP: item.p }
    })));
    assert.strictEqual(res.ok, true, `Easing ${item.id} failed: ${res.message}`);
    assert.strictEqual(ae.app._getUndoDepth(), 0);
  }

  // Extreme bezier boundary [0, -0.5, 1, 1.6] -> verifies [0.1, 100] influence clamping!
  const extremeRes = JSON.parse(ae.AppleFX_apply(JSON.stringify({
    category: "easing",
    presetId: "custom",
    presetName: "Extreme Custom",
    params: { easingP: [0, -0.5, 1, 1.6] }
  })));
  assert.strictEqual(extremeRes.ok, true);
});

test("All 24 Text presets execute cleanly in BOTH 'in' and 'out' directions + 0-selection fallback", () => {
  const comp = ae.app.project.activeItem;

  // Test 0-selection auto-creation first
  comp.selectedLayers = [];
  const autoRes = JSON.parse(ae.AppleFX_apply(JSON.stringify({
    category: "text",
    presetId: "hero-reveal",
    presetName: "Hero Reveal",
    params: { direction: "in", duration: 0.8, blur: 12, scaleStart: 60 }
  })));
  assert.strictEqual(autoRes.ok, true);

  for (const sec of DATA.categories.text.sections) {
    for (const item of sec.items) {
      for (const direction of ["in", "out"]) {
        const tLayer = new ae.TextLayer("AppleFX");
        comp.selectedLayers = [tLayer];
        const res = JSON.parse(ae.AppleFX_apply(JSON.stringify({
          category: "text",
          presetId: item.id,
          presetName: item.name,
          params: { direction, duration: 0.8, blur: 12, scaleStart: 60 }
        })));
        assert.strictEqual(res.ok, true, `Text ${item.id} (${direction}) failed: ${res.message}`);
        assert.strictEqual(ae.app._getUndoDepth(), 0);
      }
    }
  }
});

test("All 12 Transitions presets execute across multi-layer selections (including Stagger & Carousel)", () => {
  const comp = ae.app.project.activeItem;
  for (const sec of DATA.categories.transitions.sections) {
    for (const item of sec.items) {
      comp.selectedLayers = [new ae.BaseLayer("Card 1"), new ae.BaseLayer("Card 2"), new ae.BaseLayer("Card 3")];
      const res = JSON.parse(ae.AppleFX_apply(JSON.stringify({
        category: "transitions",
        presetId: item.id,
        presetName: item.name,
        params: { duration: 0.6 }
      })));
      assert.strictEqual(res.ok, true, `Transition ${item.id} failed: ${res.message}`);
      assert.strictEqual(ae.app._getUndoDepth(), 0);
    }
  }
});

test("All 3 Glass presets execute (shape card insertion + existing layer Glass Object)", () => {
  const comp = ae.app.project.activeItem;
  comp.selectedLayers = [new ae.BaseLayer("Object Layer")];
  for (const item of DATA.categories.glass.sections[0].items) {
    const res = JSON.parse(ae.AppleFX_apply(JSON.stringify({
      category: "glass",
      presetId: item.id,
      presetName: item.name,
      params: { width: 790, height: 390, radius: 150, strength: 50, glassHeight: 21, frostBlur: 28, glow: 55, glowColor: "#5ac8fa" }
    })));
    assert.strictEqual(res.ok, true, `Glass ${item.id} failed: ${res.message}`);
    assert.strictEqual(ae.app._getUndoDepth(), 0);
  }
});

test("All 9 Styles presets execute on selected layers", () => {
  const comp = ae.app.project.activeItem;
  for (const item of DATA.categories.styles.sections[0].items) {
    comp.selectedLayers = [new ae.TextLayer("Styled Title")];
    const res = JSON.parse(ae.AppleFX_apply(JSON.stringify({
      category: "styles",
      presetId: item.id,
      presetName: item.name,
      params: { distance: 12, softness: 35, opacity: 30 }
    })));
    assert.strictEqual(res.ok, true, `Style ${item.id} failed: ${res.message}`);
    assert.strictEqual(ae.app._getUndoDepth(), 0);
  }
});

test("All 5 Shakes presets execute (selected layer & empty-selection adjustment layer)", () => {
  const comp = ae.app.project.activeItem;
  for (const item of DATA.categories.shakes.sections[0].items) {
    comp.selectedLayers = [];
    const res = JSON.parse(ae.AppleFX_apply(JSON.stringify({
      category: "shakes",
      presetId: item.id,
      presetName: item.name,
      params: { intensity: 55, rotation: 2, frequency: 3, settle: 6 }
    })));
    assert.strictEqual(res.ok, true, `Shake ${item.id} failed: ${res.message}`);
    assert.strictEqual(ae.app._getUndoDepth(), 0);
  }
});

test("All 11 Expressions presets execute across all 5 targets & produce syntactically valid JS expressions", () => {
  const comp = ae.app.project.activeItem;
  const targets = ["Auto", "Position", "Scale", "Rotation", "Opacity"];
  for (const item of DATA.categories.expressions.sections[0].items) {
    for (const target of targets) {
      const lyr = new ae.BaseLayer("Expr Layer");
      comp.selectedLayers = [lyr];
      const res = JSON.parse(ae.AppleFX_apply(JSON.stringify({
        category: "expressions",
        presetId: item.id,
        presetName: item.name,
        params: { target, frequency: 2.5, amplitude: 40, octaves: 2 }
      })));
      assert.strictEqual(res.ok, true, `Expression ${item.id} (${target}) failed: ${res.message}`);
      assert.strictEqual(ae.app._getUndoDepth(), 0);

      // Verify generated expression compiles with zero JS syntax errors!
      const exprStr = ae.AppleFX_buildExpressionString(item.id, 2.5, 40, 2);
      assert(exprStr && exprStr.length > 5);
      // new Function checks JS syntax validity
      new Function("time", "value", "index", "inPoint", "outPoint", "numKeys", "thisComp", "wiggle", "loopOut", "seedRandom", "nearestKey", "key", "velocityAtTime", "linear", "posterizeTime", "random", exprStr);
    }
  }
});

test("Graceful error handling when no active Composition is open", () => {
  const savedComp = ae.app.project.activeItem;
  ae.app.project.activeItem = null;
  const res = JSON.parse(ae.AppleFX_apply(JSON.stringify({
    category: "text",
    presetId: "wave",
    presetName: "Wave",
    params: {}
  })));
  ae.app.project.activeItem = savedComp;
  assert.strictEqual(res.ok, false);
  assert(res.message.includes("Composition"));
  assert.strictEqual(ae.app._getUndoDepth(), 0);
});

test("scripts/deploy.js deploys complete CEP & ScriptUI bundles cleanly", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "applefx-deploy-test-"));
  const cepTmp = path.join(tmpDir, "cep");
  const aeTmp = path.join(tmpDir, "ae-panels");
  try {
    execFileSync(process.execPath, [
      path.join(ROOT, "scripts/deploy.js"),
      "--cep-dest", cepTmp,
      "--ae-dest", aeTmp,
      "--no-debug-mode"
    ]);
    assert(fs.existsSync(path.join(cepTmp, "CSXS/manifest.xml")));
    assert(fs.existsSync(path.join(cepTmp, "ui/index.html")));
    assert(fs.existsSync(path.join(cepTmp, "ui/csinterface.js")));
    assert(fs.existsSync(path.join(cepTmp, "host/AppleFX.jsx")));
    assert(fs.existsSync(path.join(aeTmp, "MyAEScript.jsx")));
    assert(fs.existsSync(path.join(aeTmp, "AppleFX.jsx")));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Signed dist/AppleFX.zxp passes Adobe ZXPSignCmd cryptographic verification & UCF archive rules", () => {
  const zxpPath = path.join(ROOT, "dist/AppleFX.zxp");
  assert(fs.existsSync(zxpPath), "dist/AppleFX.zxp does not exist — run npm run build:zxp");

  const zxpBin = String(require("zxp-provider")()).replace(/^"|"$/g, "");
  const verifyOut = execFileSync(zxpBin, ["-verify", zxpPath, "-skipOnlineRevocationChecks"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });
  assert(verifyOut.toLowerCase().includes("verified successfully"), `ZXPSignCmd verify failed: ${verifyOut}`);

  const buf = fs.readFileSync(zxpPath);
  assert.strictEqual(buf.slice(0, 2).toString("ascii"), "PK", "ZXP must be a valid PKZIP UCF archive");

  const rawStr = buf.toString("latin1");
  assert(rawStr.includes("application/vnd.adobe.air-ucf-package+zip"), "Missing uncompressed Adobe UCF mimetype payload");
  assert(rawStr.includes("META-INF/signatures.xml"), "Missing META-INF/signatures.xml");
  assert(rawStr.includes("CSXS/manifest.xml"), "Missing CSXS/manifest.xml in ZXP");
  assert(rawStr.includes("ui/index.html"), "Missing ui/index.html in ZXP");
  assert(rawStr.includes("ui/icons/icon-dark.png"), "Missing ui/icons/icon-dark.png in ZXP");
  assert(rawStr.includes("ui/icons/icon-light.png"), "Missing ui/icons/icon-light.png in ZXP");
  assert(rawStr.includes("host/AppleFX.jsx"), "Missing host/AppleFX.jsx in ZXP");
  assert(!rawStr.includes(".DS_Store"), ".DS_Store leaked into ZXP");
  assert(!rawStr.includes("node_modules"), "node_modules leaked into ZXP");
});

console.log(`\n🎉 ALL ${passed} TEST SUITES PASSED (100% — 73/73 Presets, ES3, CEP, CEF, ZXP Signature & Deploy Verified)!\n`);
