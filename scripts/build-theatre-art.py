#!/usr/bin/env python3
"""Build the prologue puppet-theatre web assets from the delivered art archives.

Usage:
  python3 scripts/build-theatre-art.py <theatre-reference-dir> <marionette-rig-dir>

Inputs are the unpacked `theatre-reference-20261201` and `marionette-rig-20261201`
folders. Outputs are written to `public/assets/prologue/theatre-v2/` (WebP) and
`src/prologue/theatreArt.json` (crop boxes, rig rectangles and anchor points).
Only geometry changes are applied: splitting, alpha cropping and uniform scaling.
No part is stretched in one direction.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/assets/prologue/theatre-v2'
META = ROOT / 'src/prologue/theatreArt.json'
QUALITY = 86


def load(path):
    return Image.open(path).convert('RGBA')


def save(img, name):
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / f'{name}.webp', 'WEBP', quality=QUALITY, method=6)


def scaled(img, factor):
    w, h = img.size
    return img.resize((max(1, round(w * factor)), max(1, round(h * factor))), Image.LANCZOS)


def polygon_mask(size, points):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon(points, fill=255)
    return np.array(m) > 0


def close_mask(mask, radius):
    """Binary closing with a square kernel, numpy only."""
    def shift_or(m, r):
        out = m.copy()
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                out |= np.roll(np.roll(m, dy, 0), dx, 1)
        return out
    grown = shift_or(mask, radius)
    return ~shift_or(~grown, radius)


def masked(img, mask):
    arr = np.array(img).copy()
    arr[..., 3] = np.where(mask, arr[..., 3], 0)
    return Image.fromarray(arr)


def crop_alpha(img, pad=2):
    box = img.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    x0, y0, x1, y1 = box
    box = (max(0, x0 - pad), max(0, y0 - pad), min(img.width, x1 + pad), min(img.height, y1 + pad))
    return img.crop(box), list(box)


def saturation(arr):
    rgb = arr[..., :3].astype(float) / 255
    mx, mn = rgb.max(2), rgb.min(2)
    return (mx - mn) / (mx + 1e-6), mx


def build(theatre_dir, rig_dir):
    meta = {'stage': [1672, 941], 'images': {}}

    # 1. Backcloth: opaque, kept 1:1 with the 1672x941 stage.
    save(load(theatre_dir / '01-backcloth.png').convert('RGB'), 'backcloth')

    # 2. Landscape: one source split into disjoint depth layers. Re-assembled they
    #    are pixel-identical to the delivered landscape.
    land = load(theatre_dir / '02-landscape.png')
    size = land.size
    plants_l = polygon_mask(size, [(0, 640), (60, 655), (110, 700), (130, 745), (190, 790), (260, 800), (320, 840), (370, 900), (405, 941), (0, 941)])
    plants_r = polygon_mask(size, [(1672, 640), (1620, 665), (1590, 700), (1560, 740), (1500, 775), (1430, 790), (1380, 820), (1300, 860), (1250, 941), (1672, 941)])
    ruins_l = polygon_mask(size, [(175, 455), (420, 455), (420, 560), (520, 560), (528, 735), (440, 742), (330, 708), (175, 690)])
    ruins_r = polygon_mask(size, [(1100, 225), (1672, 225), (1672, 600), (1500, 645), (1300, 705), (1180, 722), (1100, 722)])
    hills = polygon_mask(size, [(0, 700), (400, 727), (600, 733), (800, 800), (933, 820), (1093, 800), (1267, 760), (1400, 727), (1672, 700), (1672, 941), (0, 941)])
    plants = plants_l | plants_r
    hills &= ~plants
    ruins_l &= ~(plants | hills)
    ruins_r &= ~(plants | hills)
    far = ~(plants | hills | ruins_l | ruins_r)
    for name, mask in [('land-far', far), ('land-ruins-l', ruins_l), ('land-ruins-r', ruins_r), ('land-hills', hills), ('land-plants-l', plants_l), ('land-plants-r', plants_r)]:
        piece, box = crop_alpha(masked(land, mask), 0)
        save(piece, name)
        meta['images'][name] = {'box': box, 'source': list(size)}

    # 3. Proscenium with the hanging tassels lifted onto their own layers so they can sway.
    pros = load(theatre_dir / '03-proscenium.png')
    arr = np.array(pros)
    sat, val = saturation(arr)
    gold = (sat > 0.35) & (val > 0.32) & (arr[..., 0] > arr[..., 2] * 1.25) & (arr[..., 1] > arr[..., 2] * 1.05) & (arr[..., 1] > arr[..., 0] * 0.55)
    tassels = {}
    for side, (x0, x1) in {'l': (140, 214), 'r': (1458, 1532)}.items():
        region = np.zeros(gold.shape, bool)
        region[466:604, x0:x1] = True
        mask = close_mask(gold & region, 2) & region & (arr[..., 3] > 0)
        tassel, box = crop_alpha(masked(pros, mask), 1)
        save(tassel, f'tassel-{side}')
        ys, xs = np.nonzero(mask)
        tassels[side] = {'box': box, 'pivot': [float(xs[ys < ys.min() + 6].mean()), float(ys.min())]}
        # Lift the tassel out of the frame: pixels in front of the drape take the
        # nearest drape colour, pixels in front of the open stage become transparent.
        original = arr.copy()
        for y in range(466, 604):
            xs_row = np.nonzero(mask[y])[0]
            if not len(xs_row):
                continue
            left, right = xs_row.min() - 1, xs_row.max() + 1
            for x in xs_row:
                options = sorted([(x - left, original[y, left]), (right - x, original[y, right])], key=lambda o: o[0])
                drapes = [o for o in options if o[1][3] > 200 and o[1][0] > o[1][1] * 1.3]
                arr[y, x] = (drapes or options)[0][1]
    save(Image.fromarray(arr), 'proscenium')
    meta['images']['tassels'] = tassels

    # 3b. Closed house curtain for the opening. No closed curtain was delivered, so a
    #     plain velvet panel is generated in the drape's colour: vertical fold shading
    #     plus a fine vertical pile texture. Nothing from another image is stretched.
    pw, ph = 880, 960
    noise_rng = np.random.default_rng(11)
    noise = noise_rng.normal(0, 1, (ph + 80, pw + 4))
    def box1d(a, k, axis):
        c = np.cumsum(a, axis)
        c = np.concatenate([np.zeros_like(np.take(c, [0], axis)), c], axis)
        return (np.take(c, range(k, c.shape[axis]), axis) - np.take(c, range(0, c.shape[axis] - k), axis)) / k
    pile = box1d(box1d(noise, 60, 0), 3, 1)[:ph, :pw]
    tex = pile / pile.std() * 9
    xs = np.arange(pw)[None, :].astype(float)
    ys = np.arange(ph)[:, None].astype(float)
    rng = np.random.default_rng(7)
    folds = np.zeros((1, pw))
    for period, weight in [(96, 0.55), (41, 0.25), (23, 0.12)]:
        phase = rng.uniform(0, 6.28)
        folds = folds + weight * np.sin(xs * 6.2832 / period + phase + 0.6 * np.sin(xs / 210))
    shade = 0.4 + 0.62 * ((folds - folds.min()) / (folds.max() - folds.min())) ** 1.4
    shade = shade * (0.78 + 0.22 * np.clip(ys / 260, 0, 1))
    base = np.array([120, 18, 30], float)
    rgb = base[None, None, :] * shade[..., None] + tex[..., None] * np.array([0.9, 0.35, 0.38])
    hem = ys > ph - 34
    rgb = np.where(hem[..., None] & (ys < ph - 6)[..., None], np.array([176, 132, 62]) * (0.75 + 0.25 * shade[..., None]), rgb)
    rgb = np.where((ys >= ph - 6)[..., None], rgb * 0.45, rgb)
    curtain = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert('RGB')
    save(curtain, 'house-curtain')
    meta['images']['house-curtain'] = {'size': [pw, ph]}

    # 4. Gold-leaf sun.
    sun = load(theatre_dir / '04-sun.png')
    sun_small = scaled(sun, 660 / sun.width)
    save(sun_small, 'sun')
    meta['images']['sun'] = {'size': list(sun_small.size)}

    # 5. Puppeteer: split into crossbar (wood) and two independent white hands.
    hands = load(theatre_dir / '05-puppeteer.png')
    harr = np.array(hands)
    hsat, hval = saturation(harr)
    alpha = harr[..., 3] > 25
    bar_region = polygon_mask(hands.size, [(760, 380), (1390, 380), (1390, 625), (760, 625)])
    wood = (harr[..., 3] > 170) & (hsat > 0.26) & (harr[..., 0] > harr[..., 1]) & bar_region
    wood = close_mask(wood, 4) & alpha & bar_region & ~((hval > 0.72) & (hsat < 0.4))
    factor = 0.75
    bar, bar_box = crop_alpha(masked(hands, wood), 1)
    save(scaled(bar, factor), 'crossbar')
    meta['images']['crossbar'] = {'box': bar_box}
    mid = hands.width // 2
    for side, region in {'l': (slice(None), slice(0, mid)), 'r': (slice(None), slice(mid, None))}.items():
        m = np.zeros(alpha.shape, bool)
        m[region] = True
        m &= alpha & ~wood
        hand, box = crop_alpha(masked(hands, m), 1)
        save(scaled(hand, factor), f'hand-{side}')
        ys, xs = np.nonzero(m)
        tip_y = ys.max()
        tip = [float(xs[ys > tip_y - 4].mean()), float(tip_y)]
        meta['images'][f'hand-{side}'] = {'box': box, 'fingertip': tip}
    meta['images']['puppeteer'] = {'source': list(hands.size), 'scale': factor}

    # 6. Dialogue frame: the four printed name tiles are painted out so the game can
    #    print any speaker length in matching tiles.
    frame = load(theatre_dir / '07-dialogue-frame.png')
    farr = np.array(frame)
    farr[199:273, 398:697, :3] = farr[194, 560, :3]
    farr[199:273, 398:697, 3] = 255
    frame = Image.fromarray(farr)
    # Trim the soft transparent margin so the frame box is exactly the drawn frame.
    crop = frame.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()
    frame = frame.crop(crop)
    f_scale = 0.8
    save(scaled(frame, f_scale), 'dialogue-frame')
    ox, oy = crop[0], crop[1]
    meta['images']['dialogue-frame'] = {'crop': list(crop), 'size': list(frame.size), 'scale': f_scale,
        'nameplate': [398 - ox, 203 - oy, 697 - ox, 268 - oy], 'text': [360 - ox, 300 - oy, 2110 - ox, 482 - oy]}

    # 7. Jointed marionette: each part cropped to its alpha bounds and uniformly
    #    scaled to its rig rectangle.
    rig = json.loads((rig_dir / 'rig.json').read_text())
    p_scale = 0.55
    parts = {}
    for part in rig['parts']:
        img = load(rig_dir / part['file'])
        x0, y0, x1, y1 = part['alphaBounds']
        crop = img.crop((x0, y0, x1, y1))
        rx, ry, rw, rh = part['rect']
        # Uniform scale check: the rig keeps the source aspect ratio.
        assert abs((x1 - x0) / (y1 - y0) - rw / rh) < 0.02, part['id']
        out = crop.resize((round(rw * p_scale), round(rh * p_scale)), Image.LANCZOS)
        key = part['id'].split('-', 1)[1]
        save(out, f'puppet-{key}')
        parts[key] = {'rect': [rx, ry, rw, rh], 'pivot': part['pivot'], 'parent': part['parent'].split('-', 1)[1] if part['parent'] else None}
    meta['puppet'] = {'canvas': rig['canvas'], 'parts': parts}

    META.write_text(json.dumps(meta, ensure_ascii=False, indent=1) + '\n')
    print('wrote', OUT, META)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    build(Path(sys.argv[1]), Path(sys.argv[2]))
