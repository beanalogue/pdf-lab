#!/usr/bin/env python3
"""S&R Lab PDF 작업실 브랜드 자산 — 문서실과 같은 원형 엠블럼에서 아이콘·파비콘을 만든다.

원본: attachments/2026-11-27/5917-8e7787ac116943829272fa82956f16b8.jpg (S&R Lab 원형 엠블럼)
색: 딥 틸 #133C3C · 딥 그린틸 #0F4C4C · 웜 아이보리 #F4F3EE

    python3 scripts/make-brand.py
"""
import pathlib

from PIL import Image, ImageDraw, ImageFilter

HERE = pathlib.Path(__file__).resolve().parent
APP = HERE.parent
SRC = APP.parent.parent / 'attachments' / '2026-11-27' / '5917-8e7787ac116943829272fa82956f16b8.jpg'
OUT = APP / 'public' / 'images' / 'brand'
INK = (15, 60, 60)        # #0F3C3C — 엠블럼 선 (종이 위)
TEAL = (19, 60, 60)       # #133C3C
IVORY = (244, 243, 238)   # #F4F3EE


def ink_layer(size: int, color=INK) -> Image.Image:
    """원본(흰 바탕 선화)을 size 사각형의 투명 배경 선화로 만든다."""
    src = Image.open(SRC).convert('L')
    box = (4, 2, 152, 150)
    crop = src.crop(box).resize((size, size), Image.LANCZOS).filter(ImageFilter.SMOOTH)
    alpha = Image.new('L', (size, size))
    src_px = crop.load()
    out_px = alpha.load()
    for y in range(size):
        for x in range(size):
            v = src_px[x, y]
            a = int(max(0, min(255, (205 - v) * 255 / (205 - 90))))
            if a > 0:
                cx = size / 2.0
                rr = size / 2.0 - 2
                if (x + 0.5 - cx) ** 2 + (y + 0.5 - cx) ** 2 > rr * rr:
                    a = 0
            out_px[x, y] = a
    layer = Image.new('RGBA', (size, size), color + (0,))
    layer.putalpha(alpha)
    return layer


def rounded(size: int, radius_ratio: float = 0.22, bg=IVORY) -> Image.Image:
    base = Image.new('RGBA', (size, size), bg + (255,))
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=255
    )
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(base, (0, 0), mask)
    return out


def icon(size: int, maskable: bool = False) -> Image.Image:
    card = Image.new('RGBA', (size, size), IVORY + (255,)) if maskable else rounded(size)
    inner = int(size * (0.62 if maskable else 0.74))
    mark = ink_layer(inner, TEAL)
    card.alpha_composite(mark, ((size - inner) // 2, (size - inner) // 2))
    return card


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    # 밝은 바탕용 로고(어두운 선) · 어두운 바탕용 로고(아이보리 선)
    ink_layer(512, TEAL).save(OUT / 'srlab-emblem-ink.png')
    ink_layer(512, IVORY).save(OUT / 'srlab-emblem-ivory.png')

    for size in (32, 48, 96, 180, 192, 256, 512):
        p = OUT / f'icon-{size}.png'
        icon(size).save(p)
        print('wrote', p)

    icon(512, maskable=True).save(OUT / 'icon-maskable-512.png')

    ico = [icon(s).convert('RGBA') for s in (16, 32, 48, 64)]
    ico[0].save(
        APP / 'public' / 'favicon.ico',
        format='ICO',
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64)],
    )
    print('wrote favicon.ico')


if __name__ == '__main__':
    main()
