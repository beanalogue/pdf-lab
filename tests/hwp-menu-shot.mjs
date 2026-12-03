import { chromium } from 'playwright-core';

const b = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox'],
});
const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, locale: 'ko-KR' });
const p = await ctx.newPage();
await p.goto('https://beanalogue.github.io/hwp-web/', { waitUntil: 'networkidle' });
await p.waitForTimeout(2500);
await p.click('.hwp-file-bar__menu');
await p.waitForTimeout(800);
const found = await p.getByText('PDF 작업실').count();
const href = await p.evaluate(() => {
  const item = [...document.querySelectorAll('.hwp-menu__item')].find((b) =>
    b.textContent.includes('PDF 작업실')
  );
  return item ? item.textContent.replace(/\s+/g, ' ').trim() : null;
});
await p.screenshot({ path: '/workspace/work/pdf-lab/artifacts/hwp-web-menu.png' });
console.log('pdf-lab menu items:', found, '|', href);
await b.close();
