#!/usr/bin/env python3
"""Build the per-speaker town dialogue boxes from the delivered character dialogue pack.

Usage: python3 scripts/build-dialogue-art.py <unzipped thousand-masks-character-dialogue-ui folder>

Each delivered PNG is a whole dialogue box (1536x512, transparent above the box) with the speaker's name plate
and bust already painted in; the head rises above the box. Files are only converted to WebP, never cropped
or scaled, because the game places the line text by fractions of this exact canvas (see .c1-talk.has-frame
in src/chapter1/chapter1.css): text area x 130-1100, y 330-480; the painted next marker sits at (1058, 460).
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/assets/chapter1/dialogue'
# Delivered file name -> (game npc id, expression).
FILES = {'bram': ('bram', 'neutral'), 'evan': ('evan', 'neutral'), 'gren': ('gren', 'neutral'), 'hos': ('hos', 'neutral'),
         'ida': ('ida', 'neutral'), 'kyle': ('kyle', 'neutral'), 'marta-neutral': ('martha', 'neutral'),
         'marta-laugh': ('martha', 'laugh'), 'milo-lina': ('children', 'neutral'), 'orna': ('orna', 'neutral'),
         'rio': ('lio', 'neutral')}
SIZE = (1536, 512)


def main(src: Path):
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (npc, expression) in FILES.items():
        img = Image.open(src / f'{name}.png').convert('RGBA')
        if img.size != SIZE:
            sys.exit(f'{name}.png is {img.size}, expected {SIZE}')
        out = OUT / f'{npc}-{expression}.webp'
        img.save(out, 'WEBP', quality=88, method=6)
        print(out.relative_to(ROOT), img.size)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
