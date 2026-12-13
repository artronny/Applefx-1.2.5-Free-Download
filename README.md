# AppleFX 1.2.5 — After Effects Extension (`.zxp`)

Complete Adobe After Effects CEP extension with **7 categories** and **73 presets** (`Easing`, `Text`, `Transitions`, `Glass`, `Styles`, `Shakes`, `Expressions`), digitally signed as an Adobe `.zxp` bundle for **Windows & macOS**.

---

## 1-Click ZXP Download (Windows & Mac)

- **Direct Download (`AppleFX.zxp`):**  
  👉 **[Download AppleFX.zxp](https://github.com/artronny/ae/raw/main/AppleFX.zxp)** *(or grab `dist/AppleFX-1.2.5.zxp` from this repo)*

---

## Install on Windows or Mac (via ZXPInstaller)

1. Download **[AppleFX.zxp](https://github.com/artronny/ae/raw/main/AppleFX.zxp)**.
2. Open **[ZXPInstaller](https://zxpinstaller.com/)** or **[aescripts + aeplugins ZXP/UXP Installer](https://aescripts.com/learn/zxp-installer/)**.
3. **Drag & Drop `AppleFX.zxp`** onto the installer window.
4. Restart **Adobe After Effects** and open:
   > **`Window > Extensions > AppleFX`**

*(Tip: Make sure **`Edit > Preferences > Scripting & Expressions > Allow Scripts to Write Files and Access Network`** is enabled in After Effects.)*

### Alternative 1-Click Windows Install (Without ZXPInstaller)
If you clone or download this repository as a `.zip` on Windows, simply double-click **`install-windows.bat`**. It automatically enables CEP `PlayerDebugMode` (`CSXS 7–12`) and installs the extension into `%APPDATA%\Adobe\CEP\extensions\com.applefx.panel`.

---

## Project Structure

```text
ae-script-project/
├── AppleFX.zxp              # Ready-to-install signed ZXP package
├── dist/
│   ├── AppleFX.zxp          # Signed ZXP package
│   └── AppleFX-1.2.5.zxp    # Versioned signed ZXP package
├── CSXS/
│   └── manifest.xml         # Adobe CEP 7+ manifest (AE CC 2018 – 2026+)
├── ui/                      # Studio UI (HTML, CSS, 73 presets, CSInterface bridge)
├── host/
│   └── AppleFX.jsx          # Pure ES3 After Effects ExtendScript engine
├── src/
│   └── MyAEScript.jsx       # Standalone dockable ScriptUI fallback panel
├── scripts/
│   ├── build-zxp.js         # Official Adobe ZXPSignCmd packager & verifier
│   ├── deploy.js            # Local Mac/Windows CEP & ScriptUI deployer
│   ├── serve-ui.js          # Localhost UI preview server (port 4173)
│   └── test-all.js          # 0–100% automated ES3, CEP & ZXP test suite
└── install-windows.bat      # 1-click Windows installer helper
```

## Developer Commands

```bash
npm install          # Install dev dependencies (zxp-sign-cmd)
npm run ui           # Preview UI at http://localhost:4173
npm run zxp          # Build & cryptographically verify AppleFX.zxp
npm run deploy       # Deploy unpacked extension directly to local CEP folder
npm test             # Run all 18 automated ES3, CEP, CEF & ZXP tests
```
