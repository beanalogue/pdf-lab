import { chromium } from 'playwright-core';

const b = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox'],
});
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR' });
const p = await ctx.newPage();
const errors = [];
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto('https://beanalogue.github.io/pdf-lab/', { waitUntil: 'networkidle' });
await p.waitForTimeout(2000);
await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await p.waitForTimeout(900);
await p.screenshot({ path: '/workspace/work/pdf-lab/artifacts/live-footer.png' });
const footer = await p.evaluate(() => document.querySelector('.srlab-footer')?.innerText.replace(/\s+/g, ' ').slice(0, 200));
console.log('footer:', footer);
console.log('errors:', errors.length);

// 카드를 눌러 도구가 페이지 안에서 열리는지
await p.evaluate(() => window.scrollTo(0, 0));
const card = p.locator('#tool-grid .tool-card', { hasText: 'PDF 병합' }).first();
await card.scrollIntoViewIfNeeded();
await card.click();
await p.waitForTimeout(2500);
const opened = await p.evaluate(() => ({
  visible: !document.getElementById('tool-interface')?.classList.contains('hidden'),
  title: document.getElementById('tool-interface')?.innerText.replace(/\s+/g, ' ').slice(0, 80),
}));
console.log('in-page tool:', JSON.stringify(opened));
await p.screenshot({ path: '/workspace/work/pdf-lab/artifacts/live-tool-inpage.png' });
await b.close();
