#!/usr/bin/env python3
"""Build the P2 art (town people, portraits, objects, prologue dungeon) from the delivered archive.

Usage: python3 scripts/build-p2-art.py <unzipped thousand-masks-p2-processed folder>

Only alpha cropping and uniform scaling are applied, never stretching or repainting.
- Town standing figures: one shared scale (50%), so their heights stay relative to each other.
- Portraits: one shared scale (70%).
- Objects: 50%.
- Prologue dungeon backgrounds: kept at 1672x941.
- Prologue puppets: each side puppet cropped and scaled to 680 px tall (the puppet config's sourceHeight);
  front puppets the same.
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TOWN = ROOT / 'public/assets/chapter1'
PROLOGUE = ROOT / 'public/assets/prologue/dungeon-v2'
# Delivered file names → game ids.
PEOPLE = {'bram': 'bram', 'evan': 'evan', 'gren': 'gren', 'hos': 'hos', 'ida': 'ida', 'kyle': 'kyle',
          'marta': 'martha', 'milo-lina': 'children', 'orna': 'orna', 'rio': 'lio'}


def crop(path: Path) -> Image.Image:
    img = Image.open(path).convert('RGBA')
    return img.crop(img.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox())


def scaled(img: Image.Image, factor: float) -> Image.Image:
    return img.resize((round(img.width * factor), round(img.height * factor)), Image.LANCZOS)


def save(img: Image.Image, out: Path, quality=88):
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, 'WEBP', quality=quality, method=6)
    print(out.relative_to(ROOT), img.size)


def main(src: Path):
    for name, gid in PEOPLE.items():
        save(scaled(crop(src / 'standing' / f'{name}.png'), .5), TOWN / 'standing' / f'{gid}.webp')
    for f in sorted((src / 'portraits').glob('*.png')):
        name, expression = f.stem.rsplit('-', 1)
        save(scaled(crop(f), .7), TOWN / 'portraits' / f'{PEOPLE[name]}-{expression}.webp')
    for name, out in [('noticeboard', 'board'), ('cottage-window-100-marks', 'window'), ('confessional', 'confessional')]:
        save(scaled(crop(src / 'objects' / f'{name}.png'), .5), TOWN / 'objects' / f'{out}.webp')
    for name, out in [('corridor-of-betrayal', 'betrayal'), ('unanswered-chapel', 'chapel'), ('nameless-altar', 'altar')]:
        save(Image.open(src / 'backgrounds' / f'{name}.png').convert('RGB'), PROLOGUE / f'{out}.webp', quality=86)
    for name in ['blond-front', 'blond-side', 'robe-front', 'robe-side']:
        img = crop(src / 'puppets' / f'{name}.png')
        save(scaled(img, 680 / img.height), PROLOGUE / f'{name}.webp')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
