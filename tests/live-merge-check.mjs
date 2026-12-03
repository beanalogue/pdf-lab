import { chromium } from 'playwright-core';
import { join } from 'node:path';

const APP = '/workspace/work/pdf-lab';
const b = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox'],
});
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR', acceptDownloads: true });
const p = await ctx.newPage();
const errors = [];
p.on('console', (m) => m.type() === 'error' && !/Estimating resolution/.test(m.text()) && errors.push(m.text()));
p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await p.goto('https://beanalogue.github.io/pdf-lab/merge-pdf.html', { waitUntil: 'domcontentloaded' });
await p.waitForSelector('#file-input', { state: 'attached' });
await p.setInputFiles('#file-input', [join(APP, 'samples/srlab-sample-a.pdf'), join(APP, 'samples/srlab-sample-b.pdf')]);
await p.waitForTimeout(1500);
const dl = p.waitForEvent('download', { timeout: 120000 }).catch(() => null);
await p.click('#process-btn');
const d = await dl;
if (d) await d.saveAs(join(APP, 'artifacts/live-out-merged.pdf'));
console.log('download:', d ? d.suggestedFilename() : 'none', 'errors:', errors.length, errors.slice(0, 3));
await p.screenshot({ path: join(APP, 'artifacts/live-merge-done.png') });
await b.close();
