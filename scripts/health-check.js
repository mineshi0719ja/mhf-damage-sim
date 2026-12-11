const fs = require('fs');
const path = require('path');

const htmlPath = path.join(__dirname, '..', 'index.html');
const jsDir = path.join(__dirname, '..');

if (!fs.existsSync(htmlPath)) {
  console.error('index.html not found');
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, 'utf8');

const htmlIds = new Set();
for (const m of html.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)) {
  htmlIds.add(m[1]);
}

const jsFiles = [];
function collectJs(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'scripts') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJs(full);
    else if (entry.name.endsWith('.js')) jsFiles.push(full);
  }
}
collectJs(jsDir);

const allJsContent = jsFiles.map(f => ({
  file: path.relative(jsDir, f),
  code: fs.readFileSync(f, 'utf8')
}));

const dynamicIds = new Set();
for (const { code } of allJsContent) {
  for (const m of code.matchAll(/\.id\s*=\s*["']([^"']+)["']/g)) {
    dynamicIds.add(m[1]);
  }
  for (const m of code.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)) {
    dynamicIds.add(m[1]);
  }
}

console.log('='.repeat(55));
console.log('MHF Damage Sim - Project Health Check');
console.log('='.repeat(55));

// 1. HTML <-> JS ID Check
console.log('\n[1] Missing DOM IDs referenced in JS (not in index.html or dynamically created):');
const missingIds = new Map();
for (const { file, code } of allJsContent) {
  for (const m of code.matchAll(/getElementById\(\s*["']([^"']+)["']\s*\)/g)) {
    const id = m[1];
    if (!htmlIds.has(id) && !dynamicIds.has(id)) {
      if (!missingIds.has(id)) missingIds.set(id, new Set());
      missingIds.get(id).add(file);
    }
  }
  for (const m of code.matchAll(/querySelector(?:All)?\(\s*["']#([a-zA-Z0-9_-]+)["']\s*\)/g)) {
    const id = m[1];
    if (!htmlIds.has(id) && !dynamicIds.has(id)) {
      if (!missingIds.has(id)) missingIds.set(id, new Set());
      missingIds.get(id).add(file);
    }
  }
}

if (missingIds.size === 0) {
  console.log('  OK: All referenced IDs exist.');
} else {
  for (const [id, files] of missingIds.entries()) {
    console.log(`  WARN: #${id} -> referenced in ${[...files].join(', ')}`);
  }
}

// 2. Custom data-* attributes generated vs handled
console.log('\n[2] Custom data-* attributes (generated vs event-handled):');
const generatedDataAttrs = new Set();
const handledDataAttrs = new Set();
for (const { code } of allJsContent) {
  for (const m of code.matchAll(/\b(data-[a-zA-Z0-9_-]+)\s*=/g)) {
    generatedDataAttrs.add(m[1]);
  }
  for (const m of code.matchAll(/\[(data-[a-zA-Z0-9_-]+)/g)) {
    handledDataAttrs.add(m[1]);
  }
  for (const m of code.matchAll(/getAttribute\(\s*["'](data-[a-zA-Z0-9_-]+)["']\s*\)/g)) {
    handledDataAttrs.add(m[1]);
  }
}
const unhandledData = [...generatedDataAttrs].filter(a => !handledDataAttrs.has(a));
if (unhandledData.length === 0) {
  console.log('  OK: All generated data-* attributes have matching selectors/handlers.');
} else {
  for (const attr of unhandledData) {
    console.log(`  INFO: [${attr}] is generated in JS without a matching selector/getAttribute.`);
  }
}

// 3. localStorage keys inventory
console.log('\n[3] localStorage Keys Used Across Project:');
const storageKeys = new Map();
for (const { file, code } of allJsContent) {
  for (const m of code.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(\s*["']([^"']+)["']/g)) {
    const k = m[1];
    if (!storageKeys.has(k)) storageKeys.set(k, new Set());
    storageKeys.get(k).add(file);
  }
  for (const m of code.matchAll(/const\s+[A-Z0-9_]+KEY\s*=\s*["']([^"']+)["']/g)) {
    const k = m[1];
    if (!storageKeys.has(k)) storageKeys.set(k, new Set());
    storageKeys.get(k).add(file);
  }
}
if (storageKeys.size === 0) {
  console.log('  None found.');
} else {
  for (const [k, files] of storageKeys.entries()) {
    console.log(`  - "${k}" (${[...files].join(', ')})`);
  }
}

// 4. i18n untranslated Japanese strings in index.html
console.log('\n[4] Untranslated Japanese Strings in index.html (not found in js/i18n.js):');
const i18nFile = allJsContent.find(x => x.file.replace(/\\/g, '/') === 'js/i18n.js');
const i18nCode = i18nFile ? i18nFile.code : '';
const hasJp = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/;

const strippedHtml = html
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<style[\s\S]*?<\/style>/gi, '')
  .replace(/<!--[\s\S]*?-->/g, '');

const untranslated = new Set();
for (const m of strippedHtml.matchAll(/>([^<>]+)</g)) {
  const txt = m[1].replace(/\s+/g, ' ').trim();
  if (!txt || !hasJp.test(txt)) continue;
  if (txt.startsWith('Ver ')) continue;
  if (!i18nCode.includes(txt)) {
    untranslated.add(txt);
  }
}

if (untranslated.size === 0) {
  console.log('  OK: All visible Japanese strings in index.html are present in js/i18n.js.');
} else {
  console.log(`  Found ${untranslated.size} untranslated text items in index.html:`);
  let count = 0;
  for (const item of untranslated) {
    console.log(`  - ${item}`);
    count++;
    if (count >= 60) {
      console.log(`  ... and ${untranslated.size - 60} more.`);
      break;
    }
  }
}

console.log('\n' + '='.repeat(55));
