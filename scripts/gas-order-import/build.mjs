// 合併成一個檔案，方便貼進 Apps Script：node scripts/gas-order-import/build.mjs
import fs from 'node:fs';
const at = (f) => new URL(f, import.meta.url);
fs.writeFileSync(at('./paste-into-apps-script.gs'), ['./rules.gs', './seed.gs', './sheet.gs'].map((f) => fs.readFileSync(at(f), 'utf8')).join('\n'));
