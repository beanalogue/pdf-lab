# S&R Lab PDF 작업실

S&R Lab 연구실에서 쓰는 **브라우저 전용 PDF 작업실**입니다. 합치기·나누기·압축·PDF↔Word·OCR·서명 등
118개 도구가 모두 설치 없이, 파일을 밖으로 보내지 않고 브라우저 안에서만 돌아갑니다.
[HWP 문서실](https://beanalogue.github.io/hwp-web/)과 짝을 이루는 두 번째 작업실입니다.

- 배포 주소: **https://beanalogue.github.io/pdf-lab/**
- 짝 작업실: **https://beanalogue.github.io/hwp-web/** (상단 `← HWP 문서실로`로 오갑니다)
- 원본: [BentoPDF](https://github.com/alam00000/bentopdf) v2.8.12 — AGPL-3.0

## 무엇을 바꿨나 (BentoPDF → S&R Lab PDF 작업실)

| 항목 | 내용 |
| --- | --- |
| 브랜드 | 원형 S&R Lab 엠블럼·딥 틸(`#133C3C`)·웜 아이보리(`#F4F3EE`). 파비콘·앱 아이콘·매니페스트를 문서실과 같은 계열로 새로 만듦(`scripts/make-brand.py`) |
| 팔레트 | BentoPDF의 검정·회색·인디고 토큰을 틸 팔레트로 교체(`src/css/styles.css`, `src/css/landing.css`의 `--lp-*`·`--color-gray-*`·`--color-indigo-*`) |
| 상단 바 | 엠블럼 + `S&R Lab PDF 작업실` + `PDF는 브라우저 안에서만 처리됩니다` + **`← HWP 문서실로`** 버튼(`src/partials/navbar-simple.html`) |
| 안내 문구 | 첫 화면에 `모든 PDF 처리는 이 브라우저 안에서만 실행되며, 파일은 외부 서버로 전송되지 않습니다.` |
| 푸터 | 연구실 소개·AGPL 고지·HWP 문서실/소스 링크(`src/partials/footer-simple.html`) |
| 정리한 것 | 후원 배너(ko-fi·GitHub Sponsors), 광고 지면, 히어로·기능 소개·FAQ·후기 등 영문 마케팅 섹션, 외부 마케팅 페이지 링크, 도구 화면 아래 영문 SEO/FAQ 블록 |
| 한국어 | UI 기본 언어를 한국어로(브라우저에 고른 언어가 있으면 그것을 따름). 도구 이름·버튼·안내가 한국어로 표시됨 |
| 배포 | `SIMPLE_MODE=true`(마케팅 없는 셀프호스팅 빌드) + `BASE_URL=/pdf-lab`(GitHub Pages 프로젝트 경로) |

## 도구

합치기 · 나누기 · 압축 · PDF↔Word/Excel/PPT · OCR(검색 가능한 PDF) · JPG/PNG/HEIC→PDF ·
페이지 정리(회전·삭제·추출·복제) · 워터마크·머리말/꼬리말·페이지 번호 · 서명·도장 · 암호·권한 ·
메타데이터·첨부 · PDF 텍스트 편집 · 워크플로우 빌더 등 118종.

## 빌드

```bash
npm ci
BASE_URL=/pdf-lab SIMPLE_MODE=true \
VITE_BRAND_NAME="S&R Lab PDF 작업실" \
VITE_BRAND_LOGO="images/brand/icon-96.png" \
VITE_DEFAULT_LANGUAGE=ko \
SITE_URL=https://beanalogue.github.io/pdf-lab \
npm run build:srlab
```

`npm run build:srlab` = 블로그·도구 링크 생성 → `vite build` → `scripts/srlab-postbuild.mjs`
(배포본 HTML의 표준 URL·소셜 카드·상표 표기를 연구실 기준으로 정리).

검증:

```bash
node tests/srlab-e2e.mjs home     # 데스크톱(1280×800)·모바일(390×844) 첫 화면, 콘솔 에러
node tests/srlab-e2e.mjs tools1   # 합치기·나누기·압축 실제 처리
node tests/srlab-e2e.mjs tools2   # PDF→Word·OCR 실제 처리
node tests/srlab-e2e.mjs nav      # 상단 로고 클릭 → 홈(/pdf-lab/) 200 이동 (도구 페이지 5곳)
LIVE=1 node tests/srlab-e2e.mjs nav   # 배포된 사이트에서 같은 확인
```

결과 스크린샷과 산출물은 `artifacts/`에 남습니다.

## 배포

- `main` 브랜치: 소스
- `gh-pages` 브랜치: 빌드 결과(`dist/`) — GitHub Pages가 이 브랜치를 서빙

## 라이선스

BentoPDF 원본과 같은 **AGPL-3.0**(`LICENSE`). 이 저장소의 수정본도 AGPL-3.0으로 배포합니다.
원본 저작자 표시와 라이선스 고지는 `LICENSE`·`NOTICE`에 그대로 남아 있습니다.

## 알려진 제약

- GitHub Pages는 응답 헤더를 지정할 수 없어 `Cross-Origin-Opener-Policy`/`Embedder-Policy`가 없습니다.
  그 영향으로 LibreOffice WASM을 쓰는 **Word/Excel/PPT → PDF** 변환은 이 주소에서 동작하지 않을 수 있습니다
  (PDF → Word 방향은 정상). 오피스 파일 변환이 필요하면 COOP/COEP 헤더를 붙일 수 있는 호스팅(Netlify 등)을 쓰세요.
- PyMuPDF·Ghostscript·CoherentPDF WASM은 jsDelivr CDN에서 받아 옵니다. 폐쇄망에서는 `VITE_WASM_*`로
  사내 주소를 지정해 다시 빌드해야 합니다.

## 이 배포에서 꺼 둔 도구

GitHub Pages는 `Cross-Origin-Opener-Policy`/`Embedder-Policy` 헤더를 붙일 수 없어 LibreOffice WASM이
동작하지 않습니다(브라우저 탭이 죽습니다). 그래서 오피스·문서 **→ PDF** 쪽 13개 도구
(word/excel/powerpoint/odt/ods/odp/odg/rtf/wps/wpd/pages/pub/vsd → pdf)를 `public/config.json`에서
꺼 두었습니다. 도구 목록에는 남아 있지만 열면 "이 배포에서는 사용할 수 없습니다" 안내가 나옵니다.
COOP/COEP를 붙일 수 있는 호스팅(Netlify·Cloudflare Pages)으로 옮기면 이 목록만 비우면 됩니다.
