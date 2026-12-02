#!/usr/bin/env python3
"""Build the ruins (night prayer) dialogue scene assets from the delivered archive.

Usage: python3 scripts/build-night-art.py <night-dialogue-art-20261202-v2 folder>

Writes WebP files to public/assets/prologue/ruins-v2/. Only alpha cropping and
uniform scaling are applied. The dialogue frame is the same file as the theatre
frame (identical bytes), so the theatre's processed frame is reused.
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/assets/prologue/ruins-v2'


def main(src: Path):
    OUT.mkdir(parents=True, exist_ok=True)
    Image.open(src / '03-night-prayer-background.png').convert('RGB').save(OUT / 'background.webp', 'WEBP', quality=86, method=6)
    for name, out, width in [('01-hooded-portrait.png', 'hooded', 760), ('02-blond-knight-portrait.png', 'knight', 760)]:
        img = Image.open(src / name).convert('RGBA')
        box = img.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
        img = img.crop(box)
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
        img.save(OUT / f'{out}.webp', 'WEBP', quality=88, method=6)
        print(out, box, img.size)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
