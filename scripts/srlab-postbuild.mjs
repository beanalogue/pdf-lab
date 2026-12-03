#!/usr/bin/env node
/**
 * 빌드 결과(dist)를 S&R Lab PDF 작업실에 맞게 다듬는다.
 *
 * - <html lang>을 ko로, 검색 노출은 끈다(연구실 내부 도구)
 * - BentoPDF 상표·표준 URL(canonical, og:, twitter:)을 걷어낸다
 * - 파비콘·매니페스트를 랩 브랜드 자산으로 바꾼다
 *
 * BentoPDF 원본 코드(AGPL-3.0)는 그대로 두고, 배포본의 표기만 손보는 단계다.
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = process.argv[2] || 'dist';
const BRAND = 'S&R Lab PDF 작업실';

// 사이트 홈 주소. BASE_URL(예: /pdf-lab)이 홈 링크의 유일한 기준이다.
const BASE = (process.env.BASE_URL || '/').replace(/\/?$/, '/');
const BASE_NO_SLASH = BASE.replace(/\/$/, '');
const escapedBaseNoSlash = BASE_NO_SLASH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// `href="/pdf-lab"`(끝 슬래시 없음)만 정확히 집는다. `/pdf-lab/merge-pdf.html`은 건드리지 않는다.
const BASE_LINK_RE = new RegExp(`href="${escapedBaseNoSlash}"`, 'g');

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (entry.endsWith('.html')) out.push(full);
  }
  return out;
}

function stripTagBlocks(html, patterns) {
  let out = html;
  for (const re of patterns) out = out.replace(re, '');
  return out;
}

let changed = 0;
for (const file of walk(DIST)) {
  let html = readFileSync(file, 'utf8');
  const before = html;

  html = html.replace(/<html lang="[^"]*"/g, '<html lang="ko"');

  // 상단 로고·홈 링크: base 자체를 가리키는 링크는 반드시 끝 슬래시까지 남긴다.
  // (`href="/pdf-lab"`은 GitHub Pages에서 301을 한 번 더 타고, 서비스워커·언어 처리와
  //  엮이면 404로 떨어진다. 홈 주소는 `/pdf-lab/`이다.)
  if (BASE !== '/') html = html.replace(BASE_LINK_RE, `href="${BASE}"`);

  // 표준 URL·소셜 카드: bentopdf.com을 가리키는 것들은 남기지 않는다
  html = stripTagBlocks(html, [
    /<link[^>]+rel="canonical"[^>]*>\s*/gi,
    /<meta[^>]+property="og:[^"]*"[^>]*>\s*/gi,
    /<meta[^>]+name="twitter:[^"]*"[^>]*>\s*/gi,
  ]);

  // 파비콘·매니페스트
  html = stripTagBlocks(html, [
    /<link[^>]+rel="(?:icon|apple-touch-icon|manifest)"[^>]*>\s*/gi,
  ]);
  const baseMatch = html.match(/<script[^>]+src="([^"]*?)assets\//);
  const base = baseMatch ? baseMatch[1] : '/';
  html = html.replace(
    '</head>',
    `  <link rel="manifest" href="${base}site.webmanifest" />\n` +
      `  <link rel="icon" href="${base}favicon.ico" sizes="32x32" />\n` +
      `  <link rel="icon" type="image/png" sizes="192x192" href="${base}images/brand/icon-192.png" />\n` +
      `  <link rel="apple-touch-icon" sizes="180x180" href="${base}images/brand/icon-180.png" />\n` +
      `  <meta name="robots" content="noindex, nofollow" />\n` +
      '</head>'
  );

  // 구조화 데이터(JSON-LD)의 표준 URL
  html = html.replace(
    /(<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>)/gi,
    (block) =>
      block
        .replace(/https?:\/\/(www\.)?bentopdf\.com/gi, 'https://beanalogue.github.io/pdf-lab')
        .replace(/BentoPDF/g, BRAND)
  );

  // 제목·본문 표기 (스크립트 블록은 건드리지 않는다)
  const parts = html.split(/(<script[\s\S]*?<\/script>)/i);
  for (let i = 0; i < parts.length; i += 1) {
    if (parts[i].startsWith('<script')) continue;
    parts[i] = parts[i]
      .replace(/BentoPDF/g, BRAND)
      .replace(/Bento PDF/g, BRAND)
      .replace(/bentopdf\.com/gi, 'beanalogue.github.io/pdf-lab');
  }
  html = parts.join('');

  if (html !== before) {
    writeFileSync(file, html);
    changed += 1;
  }
}

console.log(
  `srlab-postbuild: ${changed}개 HTML 파일 정리 (${relative(process.cwd(), DIST)})`
);
