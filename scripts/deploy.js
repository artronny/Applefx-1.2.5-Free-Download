const fs = require('fs');
const path = require('path');

// আপনার আফটার ইফেক্টস ভার্সন অনুযায়ী পাথটি ঠিক করে নিন (যেমন: 2024, 2025 বা 2026)
const AE_VERSION = "2025"; 
const SOURCE_FILE = path.join(__dirname, '../src/MyAEScript.jsx');

// Windows এবং Mac-এর ডিফল্ট ScriptUI Panels পাথ
const TARGET_DIR = process.platform === 'win32'
    ? `C:\\Program Files\\Adobe\\Adobe After Effects ${AE_VERSION}\\Support Files\\Scripts\\ScriptUI Panels`
    : `/Applications/Adobe After Effects ${AE_VERSION}/Scripts/ScriptUI Panels`;

const TARGET_FILE = path.join(TARGET_DIR, 'MyAEScript.jsx');

try {
    fs.copyFileSync(SOURCE_FILE, TARGET_FILE);
    console.log(`✅ সফলভাবে ডিপ্লয় হয়েছে: ${TARGET_FILE}`);
} catch (err) {
    console.error('❌ ডিপ্লয় ব্যর্থ হয়েছে! এডিটরটি Administrator হিসেবে রান করুন অথবা AE_VERSION চেক করুন।');
    console.error(err.message);
}
