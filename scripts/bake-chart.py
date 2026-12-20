"""Bake the chart's painted sea and land colouring into the basemap pictures.

The chart used to draw a mirrored ocean texture under the basemap and run an
SVG colour filter over the land on every redraw. Phones paid for both each
time the sheet moved. This script does the same sums once:

  sea  = MAP_INK.sea under the ocean texture at 57% opacity
  land = the feColorMatrix from the old StaticChart, whose alpha keeps the
         original coasts and shallows above the painted sea

Input:  public/map/overview.webp, public/map/<level>/<col>-<row>.webp
        (from scripts/build-basemap.py), src/ui/map/chartArt/ocean.webp
Output: public/chart/ with the same names, opaque.

Run: python3 scripts/bake-chart.py
"""

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'public' / 'map'
OUT = ROOT / 'public' / 'chart'
OCEAN = ROOT / 'src' / 'ui' / 'map' / 'chartArt' / 'ocean.webp'

TILE_PIXELS = 512
LEVELS = (1, 2)
OVERVIEW_SCALE = 0.5

SEA = np.array([0x27, 0x63, 0x71], dtype=np.float32) / 255
SEA_TEXTURE_OPACITY = 0.57
# The pattern repeats every 1200 map units; one picture is 600 units across.
PATTERN_UNITS = 1200

# Rows R, G, B, A of the old feColorMatrix (columns R, G, B, A, offset).
MATRIX = np.array(
    [
        [1.25, 0, 0, 0, -0.18],
        [0, 1.32, 0, 0, -0.26],
        [0, 0, 1.3, 0, -0.29],
        [13, -13, 0, 0, 0.26],
    ],
    dtype=np.float32,
)


def pattern(scale):
    """One mirrored 2x2 repeat of the ocean picture at `scale` pixels per map unit."""
    side = round(PATTERN_UNITS / 2 * scale)
    paint = np.asarray(Image.open(OCEAN).convert('RGB').resize((side, side), Image.LANCZOS))
    top = np.concatenate([paint, paint[:, ::-1]], axis=1)
    return np.concatenate([top, top[::-1]], axis=0).astype(np.float32) / 255


def sea_under(width, height, x0, y0, repeat):
    """The painted sea for a picture whose top-left pixel lies at (x0, y0) of the sheet."""
    period = repeat.shape[0]
    rows = (np.arange(height) + y0) % period
    cols = (np.arange(width) + x0) % period
    texture = repeat[rows][:, cols]
    return SEA * (1 - SEA_TEXTURE_OPACITY) + texture * SEA_TEXTURE_OPACITY


def bake(picture, x0, y0, repeat):
    rgb = np.asarray(picture.convert('RGB')).astype(np.float32) / 255
    h, w, _ = rgb.shape
    flat = np.concatenate([rgb, np.ones((h, w, 2), dtype=np.float32)], axis=2)
    out = np.clip(flat @ MATRIX.T, 0, 1)
    land, alpha = out[..., :3], out[..., 3:]
    sea = sea_under(w, h, x0, y0, repeat)
    mixed = sea * (1 - alpha) + land * alpha
    return Image.fromarray(np.round(mixed * 255).astype(np.uint8), 'RGB')


def save(image, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, 'WEBP', quality=78, method=6)


def main():
    save(
        bake(Image.open(SOURCE / 'overview.webp'), 0, 0, pattern(OVERVIEW_SCALE)),
        OUT / 'overview.webp',
    )
    for level in LEVELS:
        repeat = pattern(level)
        for tile in sorted((SOURCE / str(level)).glob('*.webp')):
            col, row = (int(n) for n in tile.stem.split('-'))
            baked = bake(Image.open(tile), col * TILE_PIXELS, row * TILE_PIXELS, repeat)
            save(baked, OUT / str(level) / tile.name)
    total = sum(f.stat().st_size for f in OUT.rglob('*.webp'))
    print(f'baked chart: {total // 1024} KB')


if __name__ == '__main__':
    main()
