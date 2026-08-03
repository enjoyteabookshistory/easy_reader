import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';

const BROWSER_CANDIDATES = [
  `${process.env.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`,
  `${process.env['PROGRAMFILES(X86)']}\\Google\\Chrome\\Application\\chrome.exe`,
  `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  `${process.env.PROGRAMFILES}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env['PROGRAMFILES(X86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
];

const executablePath = BROWSER_CANDIDATES.find((p) => p && existsSync(p));
if (!executablePath) {
  console.error('找不到 Chrome 或 Edge 瀏覽器');
  process.exit(1);
}
console.log('using browser:', executablePath);

const epubArg = process.argv[2];
const epubPath = epubArg && /^[a-zA-Z]:[\\/]/.test(epubArg)
  ? epubArg
  : fileURLToPath(new URL(`./${epubArg || 'test.epub'}`, import.meta.url));
const shot = (name) => fileURLToPath(new URL(`./shot-${name}.png`, import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--window-size=1280,900'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  page.on('console', (m) => {
    const text = m.text();
    if (text.includes('DevTools')) return;
    console.log(`[console:${m.type()}]`, text.slice(0, 300));
  });
  page.on('pageerror', (e) => console.log('[pageerror]', e.stack || e.message));

  console.log('--- 開啟書庫頁 ---');
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0', timeout: 30000 });

  console.log('--- 匯入 test.epub ---');
  const input = await page.waitForSelector('input[type=file]', { timeout: 10000 });
  await input.uploadFile(epubPath);

  await page.waitForSelector('main .grid button', { timeout: 20000 });
  await sleep(1000);
  await page.screenshot({ path: shot('library') });
  console.log('library screenshot saved');

  const cardTitle = await page.evaluate(() => document.querySelector('main .grid p')?.textContent);
  console.log('imported book title:', cardTitle);

  console.log('--- 開啟書籍 ---');
  await page.click('main .grid button');

  const iframeOk = await page
    .waitForFunction(() => document.querySelectorAll('iframe').length > 0, { timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  console.log('rendition iframe exists:', iframeOk);

  await sleep(5000);
  const readerInfo = await page.evaluate(() => {
    const iframe = document.querySelector('iframe');
    let bodyText = '';
    try {
      bodyText = iframe?.contentDocument?.body?.textContent?.trim().slice(0, 80) || '';
    } catch (e) {
      bodyText = `讀取失敗: ${e.message}`;
    }
    return {
      headerTitle: document.querySelector('header h1')?.textContent,
      percentage: document.querySelector('footer p')?.textContent,
      iframeBodyText: bodyText,
    };
  });
  console.log('reader info:', JSON.stringify(readerInfo, null, 2));
  await page.screenshot({ path: shot('reader') });
  console.log('reader screenshot saved');

  console.log('--- 測試翻頁（25 次）---');
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('ArrowRight');
    await sleep(1200);
  }
  await sleep(5000);
  const pctAfter = await page.evaluate(() => document.querySelector('footer p')?.textContent);
  console.log('percentage after 10 pages:', pctAfter);
  const detail = await page.evaluate(() => {
    return [...document.querySelectorAll('iframe')].map((iframe, i) => {
      const body = iframe?.contentDocument?.body;
      const cs = body ? getComputedStyle(body) : null;
      return {
        i,
        title: iframe?.contentDocument?.title,
        styleWidth: iframe.style.width,
        styleLeft: iframe.style.left,
        transform: iframe.style.transform || iframe.parentElement?.style.transform,
        bodyScrollWidth: body?.scrollWidth,
        columnWidth: cs?.columnWidth,
        columnGap: cs?.columnGap,
        bodyCssWidth: cs?.width,
        text: body?.textContent?.trim().slice(0, 40),
      };
    });
  });
  console.log('iframe details:', JSON.stringify(detail, null, 2));
  await page.screenshot({ path: shot('reader-p10') });
  console.log('p10 screenshot saved');
} finally {
  await browser.close();
}
