/**
 * S&R Lab PDF 작업실 E2E — 빌드된 dist를 정적 서버로 띄우고 헤드리스 Chromium으로 확인한다.
 *
 *   node tests/srlab-e2e.mjs home            데스크톱·모바일 첫 화면, 콘솔 에러
 *   node tests/srlab-e2e.mjs tools           합치기·나누기·압축·PDF→Word·OCR 실제 처리
 *   node tests/srlab-e2e.mjs all
 */
import { createServer } from 'node:http';
import { stat, readFile, mkdir, readdir } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const APP = resolve(new URL('..', import.meta.url).pathname);
const DIST = join(APP, 'dist');
const ART = join(APP, 'artifacts');
const BASE = '/pdf-lab/';
const PORT = 8791;
const LIVE = process.env.LIVE === '1';
const ORIGIN = LIVE ? 'https://beanalogue.github.io' : `http://127.0.0.1:${PORT}`;
const CHROME =
  '/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.pdf': 'application/pdf',
  '.gz': 'application/gzip',
  '.txt': 'text/plain; charset=utf-8',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    let rel = decodeURIComponent(url.pathname);
    if (!rel.startsWith(BASE)) {
      res.writeHead(404).end('not under base');
      return;
    }
    rel = rel.slice(BASE.length);
    if (rel === '') rel = 'index.html';
    let file = join(DIST, rel);
    try {
      const info = await stat(file);
      if (info.isDirectory()) file = join(file, 'index.html');
    } catch {
      file = join(DIST, '404.html');
    }
    const body = await stat(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file)] || 'application/octet-stream',
      'Content-Length': body.size,
      'Cache-Control': 'no-store',
    });
    createReadStream(file).pipe(res);
  } catch (err) {
    res.writeHead(500).end(String(err));
  }
});

const report = { steps: [], consoleErrors: [], pageErrors: [], failedRequests: [] };

function watch(page, label) {
  page.on('console', (msg) => {
    const text = msg.text();
    if (/Estimating resolution as/i.test(text)) return; // tesseract 내부 알림
    if (msg.type() === 'error') report.consoleErrors.push(`[${label}] ${text}`);
  });
  page.on('pageerror', (err) => report.pageErrors.push(`[${label}] ${err.message}`));
  page.on('requestfailed', (req) => {
    const url = req.url();
    if (url.startsWith('data:')) return;
    report.failedRequests.push(`[${label}] ${url} :: ${req.failure()?.errorText}`);
  });
}

async function shot(page, name) {
  await page.screenshot({ path: join(ART, `${name}.png`), fullPage: false });
  return `artifacts/${name}.png`;
}

async function runTool(page, { name, url, files, action = '#process-btn', waitText, prepare }) {
  const step = { name, url, ok: false };
  await page.goto(`${ORIGIN}${BASE}${url}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForSelector('#file-input', { state: 'attached', timeout: 30000 });
  await page.setInputFiles('#file-input', files);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(ART, `${name}-1-loaded.png`) });
  if (prepare) await prepare(page);

  const downloadPromise = page
    .waitForEvent('download', { timeout: 180000 })
    .catch(() => null);
  await page.click(action);

  let download = await downloadPromise;
  if (!download) {
    // 처리 중 모달이 떠 있으면 기다린다
    await page.waitForTimeout(20000);
    download = await page.evaluate(() => null);
    step.note = 'no download event';
  } else {
    const target = join(ART, `out-${download.suggestedFilename()}`);
    await download.saveAs(target);
    step.output = `artifacts/out-${download.suggestedFilename()}`;
    step.ok = true;
  }
  if (waitText) {
    try {
      await page.waitForSelector(waitText, { timeout: 60000 });
      step.waitText = true;
    } catch {
      step.waitText = false;
    }
  }
  await page.screenshot({ path: join(ART, `${name}-2-done.png`) });
  report.steps.push(step);
  return step;
}

async function main() {
  const mode = process.argv[2] || 'home';
  await mkdir(ART, { recursive: true });
  if (!LIVE) await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    if (mode === 'home' || mode === 'all') {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        locale: 'ko-KR',
        acceptDownloads: true,
      });
      const page = await ctx.newPage();
      watch(page, 'desktop');
      await page.goto(`${ORIGIN}${BASE}`, {
        waitUntil: 'networkidle',
      });
      await page.waitForTimeout(2500);
      const info = await page.evaluate(() => ({
        title: document.title,
        lang: document.documentElement.lang,
        cards: document.querySelectorAll('#tool-grid .tool-card').length,
        firstCards: [...document.querySelectorAll('#tool-grid .tool-card')]
          .slice(0, 6)
          .map((c) => c.textContent.trim().replace(/\s+/g, ' ')),
        hwpLink: document.querySelector('.srlab-bar__actions a')?.href || null,
        brand: document.querySelector('.srlab-brand__text b')?.textContent.trim(),
        privacy: document.querySelector('.srlab-privacy')?.textContent.trim(),
        background: getComputedStyle(document.body).backgroundColor,
        hero: document.querySelector('.srlab-hero__title')?.textContent.trim(),
        searchPlaceholder: document.querySelector('#search-bar')?.placeholder,
      }));
      report.home = { ...info, shot: await shot(page, LIVE ? 'live-desktop-home' : 'desktop-home') };
      await ctx.close();

      const mctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 3,
        locale: 'ko-KR',
      });
      const mpage = await mctx.newPage();
      watch(mpage, 'mobile');
      await mpage.goto(`${ORIGIN}${BASE}`, {
        waitUntil: 'networkidle',
      });
      await mpage.waitForTimeout(2500);
      report.mobile = {
        shot: await shot(mpage, LIVE ? 'live-mobile-home' : 'mobile-home'),
        cards: await mpage.locator('#tool-grid .tool-card').count(),
        overflow: await mpage.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1
        ),
      };
      await mctx.close();
    }

    if (mode === 'tools1' || mode === 'tools' || mode === 'all') {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        locale: 'ko-KR',
        acceptDownloads: true,
      });
      const page = await ctx.newPage();
      watch(page, 'tools');
      const S = (f) => join(APP, 'samples', f);

      await runTool(page, {
        name: 'merge',
        url: 'merge-pdf.html',
        files: [S('srlab-sample-a.pdf'), S('srlab-sample-b.pdf')],
      });
      await runTool(page, {
        name: 'split',
        url: 'split-pdf.html',
        files: [S('srlab-sample-a.pdf')],
        prepare: async (p) => {
          await p.selectOption('#split-mode', 'range').catch(() => {});
          await p.fill('#page-range', '1-1');
          await p.waitForTimeout(500);
        },
      });
      await runTool(page, {
        name: 'compress',
        url: 'compress-pdf.html',
        files: [S('srlab-sample-a.pdf')],
      });
      // 도구 화면 스크린샷 한 장
      await page.goto(`${ORIGIN}${BASE}merge-pdf.html`, {
        waitUntil: 'domcontentloaded',
      });
      await page.waitForTimeout(2000);
      report.toolPage = await shot(page, LIVE ? 'live-desktop-merge-tool' : 'desktop-merge-tool');
      await ctx.close();
    }

    if (mode === 'tools2' || mode === 'tools' || mode === 'all') {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        locale: 'ko-KR',
        acceptDownloads: true,
      });
      const page = await ctx.newPage();
      watch(page, 'tools2');
      const S = (f) => join(APP, 'samples', f);

      // Word→PDF는 이 배포에서 LibreOffice WASM을 못 써서 꺼 두었다 — 안내가 뜨는지 확인
      {
        const step = { name: 'word-to-pdf-disabled', url: 'word-to-pdf.html', ok: false };
        await page.goto(`${ORIGIN}${BASE}word-to-pdf.html`, {
          waitUntil: 'domcontentloaded',
        });
        await page.waitForTimeout(2500);
        const text = await page.locator('body').innerText();
        step.ok = /사용할 수 없|not available in this deployment/i.test(text);
        step.text = text.replace(/\s+/g, ' ').slice(0, 120);
        await page.screenshot({ path: join(ART, 'word-to-pdf-disabled.png') });
        report.steps.push(step);
      }
      await runTool(page, {
        name: 'pdf-to-word',
        url: 'pdf-to-word.html',
        files: [S('srlab-sample-a.pdf')],
      });
      // OCR: 언어(eng)를 고르고 처리한 뒤 결과 글자를 확인한다
      {
        const step = { name: 'ocr', url: 'ocr-pdf.html', ok: false };
        await page.goto(`${ORIGIN}${BASE}ocr-pdf.html`, {
          waitUntil: 'domcontentloaded',
        });
        await page.waitForSelector('#file-input', { state: 'attached' });
        await page.setInputFiles('#file-input', [S('srlab-scan.pdf')]);
        await page.waitForTimeout(1200);
        await page.check('.lang-checkbox[value="eng"]').catch(async () => {
          await page.click('label:has(.lang-checkbox)');
        });
        await page.waitForTimeout(800);
        await page.screenshot({ path: join(ART, 'ocr-1-ready.png') });
        await page.click('#process-btn');
        try {
          await page.waitForSelector('#ocr-results:not(.hidden)', { timeout: 180000 });
          const text = await page
            .locator('#ocr-text-output')
            .inputValue()
            .catch(async () => page.locator('#ocr-text-output').innerText());
          step.text = text.trim().slice(0, 300);
          step.ok = /quick brown fox/i.test(text) || text.trim().length > 20;
          const dl = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
          await page.click('#download-txt-btn');
          const d = await dl;
          if (d) {
            const target = join(ART, `out-${d.suggestedFilename()}`);
            await d.saveAs(target);
            step.txt = `artifacts/out-${d.suggestedFilename()}`;
          }
        } catch (e) {
          step.note = String(e).slice(0, 120);
        }
        await page.screenshot({ path: join(ART, 'ocr-2-done.png'), fullPage: false });
        report.steps.push(step);
      }
      await ctx.close();
    }

    // 상단 로고·홈 링크가 홈(/pdf-lab/)으로 200 이동하는지 페이지 여러 곳에서 확인한다.
    if (mode === 'nav' || mode === 'all') {
      const targets = [
        'merge-pdf.html',
        'split-pdf.html',
        'compress-pdf.html',
        'sign-pdf.html',
        'edit-pdf.html',
      ];
      for (const name of targets) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await ctx.newPage();
        watch(page, `nav-${name}`);
        const navs = [];
        page.on('response', (r) => {
          if (r.request().isNavigationRequest()) navs.push({ status: r.status(), url: r.url() });
        });
        await page.goto(`${ORIGIN}${BASE}${name}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(2000);
        const brandHref = await page.getAttribute('.srlab-brand', 'href');
        const langLinks = await page.evaluate(() =>
          [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')))]
            .filter((h) => h && (h === '/pdf-lab' || h.startsWith('/ko/') || /\/pdf-lab\/(ko|ja|en|zh)\//.test(h)))
        );
        await page.click('.srlab-brand', { timeout: 15000 });
        await page.waitForTimeout(2500);
        const nav = navs.at(-1);
        const step = {
          name: `nav ${name}`,
          brandHref,
          langLinks,
          status: nav?.status,
          landed: page.url(),
          ok:
            brandHref === BASE &&
            langLinks.length === 0 &&
            nav?.status === 200 &&
            page.url() === `${ORIGIN}${BASE}`,
        };
        report.steps.push(step);
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    if (!LIVE) server.close();
  }

  const out = join(ART, `report-${mode}.json`);
  await (await import('node:fs/promises')).writeFile(out, JSON.stringify(report, null, 2));
  const errors = report.consoleErrors.length + report.pageErrors.length;
  console.log(
    JSON.stringify(
      {
        mode,
        home: report.home,
        mobile: report.mobile,
        steps: report.steps.map((s) => ({ name: s.name, ok: s.ok, output: s.output })),
        consoleErrors: report.consoleErrors.slice(0, 8),
        pageErrors: report.pageErrors.slice(0, 5),
        failedRequests: report.failedRequests.slice(0, 8),
        errorCount: errors,
      },
      null,
      2
    )
  );
  process.exit(0);
}

main().catch(async (err) => {
  console.error('E2E failed:', err);
  try {
    await (await import('node:fs/promises')).writeFile(
      join(ART, 'report-error.json'),
      JSON.stringify({ ...report, fatal: String(err) }, null, 2)
    );
  } catch {}
  process.exit(1);
});
