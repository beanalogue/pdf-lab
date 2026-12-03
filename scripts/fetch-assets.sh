#!/bin/sh
# BentoPDF 원본에서 빌드에 필요한 큰 바이너리(리브레오피스 WASM, PDF.js 뷰어)를 받아 온다.
# 저장소에는 소스만 두고, 이 스크립트로 내려받아 `npm run build:srlab`을 돌린다.
set -e
cd "$(dirname "$0")/.."
TMP=$(mktemp -d)
git clone --depth 1 --filter=blob:none --sparse https://github.com/alam00000/bentopdf "$TMP/up"
git -C "$TMP/up" sparse-checkout set public/libreoffice-wasm public/pdfjs-viewer public/pdfjs-annotation-viewer
for d in libreoffice-wasm pdfjs-viewer pdfjs-annotation-viewer; do
  rm -rf "public/$d"
  cp -r "$TMP/up/public/$d" "public/$d"
done
rm -rf "$TMP"
echo "assets ready: public/libreoffice-wasm public/pdfjs-viewer public/pdfjs-annotation-viewer"
