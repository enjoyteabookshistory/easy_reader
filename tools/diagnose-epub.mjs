import { readFileSync, statSync } from 'fs';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';

const fileArg = process.argv[2];
if (!fileArg) {
  console.error('用法: node tools/diagnose-epub.mjs <epub 檔案路徑>');
  process.exit(1);
}

const path = /^[a-zA-Z]:[\\/]/.test(fileArg) ? fileArg : fileURLToPath(new URL(`../${fileArg}`, import.meta.url));
const stat = statSync(path);
console.log(`檔案: ${fileArg}`);
console.log(`大小: ${(stat.size / 1024 / 1024).toFixed(2)} MB`);

const zip = await JSZip.loadAsync(readFileSync(path));
const names = Object.keys(zip.files);
console.log(`ZIP 項目數: ${names.length}`);

// 1. mimetype 檢查（EPUB 規範：必須是第一個項目且不壓縮）
const mimetype = await zip.file('mimetype')?.async('string');
console.log(`mimetype: ${mimetype ?? '（缺失！）'}`);

// 2. DRM 加密檢查
const encryption = zip.file('META-INF/encryption.xml');
console.log(`DRM 加密 (encryption.xml): ${encryption ? '存在 — 此書有 DRM，epub.js 無法渲染' : '無'}`);

// 3. container.xml → OPF 路徑
const containerXml = await zip.file('META-INF/container.xml')?.async('string');
if (!containerXml) {
  console.log('container.xml: 缺失 — 不是有效的 EPUB');
  process.exit(1);
}
const opfPath = containerXml.match(/full-path="([^"]+)"/)?.[1];
console.log(`OPF 路徑: ${opfPath ?? '（找不到！）'}`);

// 4. OPF 解析
const opf = await zip.file(opfPath)?.async('string');
if (!opf) {
  console.log('OPF: 讀取失敗');
  process.exit(1);
}
const version = opf.match(/<package[^>]*version="([^"]+)"/)?.[1];
console.log(`EPUB 版本: ${version ?? '未知'}`);
console.log(`固定版面 (fixed-layout): ${/pre-paginated/.test(opf) ? '是' : '否'}`);

const spineItems = [...opf.matchAll(/<itemref[^>]*idref="([^"]+)"/g)].map((m) => m[1]);
console.log(`spine 章節數: ${spineItems.length}`);

const manifest = {};
for (const m of opf.matchAll(/<item\s[^>]*>/g)) {
  const tag = m[0];
  const id = tag.match(/\bid="([^"]+)"/)?.[1];
  const href = tag.match(/\bhref="([^"]+)"/)?.[1];
  const mediaType = tag.match(/\bmedia-type="([^"]+)"/)?.[1];
  if (id && href) manifest[id] = { href, mediaType };
}
const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';

let missing = 0;
let totalContentBytes = 0;
for (const idref of spineItems) {
  const item = manifest[idref];
  if (!item) {
    console.log(`  [缺 manifest] idref=${idref}`);
    missing++;
    continue;
  }
  const file = zip.file(opfDir + item.href);
  if (!file) {
    console.log(`  [缺檔案] ${item.href}`);
    missing++;
  }
}
console.log(`spine 缺失項目: ${missing}`);

// 5. 內容大小統計（圖片過多/過大會拖慢渲染與 locations 生成）
const sizes = [];
for (const [name, file] of Object.entries(zip.files)) {
  if (file.dir) continue;
  const data = await file.async('uint8array');
  sizes.push([name, data.length]);
  totalContentBytes += data.length;
}
sizes.sort((a, b) => b[1] - a[1]);
console.log(`解壓後總大小: ${(totalContentBytes / 1024 / 1024).toFixed(2)} MB`);
console.log('最大的 5 個檔案:');
for (const [name, size] of sizes.slice(0, 5)) {
  console.log(`  ${(size / 1024 / 1024).toFixed(2)} MB  ${name}`);
}
