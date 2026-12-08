"""
Renders src/assets/basemap.webp: the parchment-style base of the sea map
(paper, sea, land tinted by shaded relief, coast ripples, rivers, lakes).
Vector layers (coastline, routes, ports, labels) are drawn over it in SVG.

Sources, all Natural Earth 1:50m (public domain, https://www.naturalearthdata.com):
  geojson from https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
    ne_50m_land, ne_50m_lakes, ne_50m_rivers_lake_centerlines
  raster SR_50M.tif from https://naturalearth.s3.amazonaws.com/50m_raster/SR_50M.zip

Usage (needs Pillow):
  python3 scripts/build-basemap.py <folder with the .geojson files and SR_50M.tif>

Keep BOUNDS and the scale in step with src/ui/map/projection.ts.
"""

import json
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None

WEST, EAST, SOUTH, NORTH = -19, 33, 29.5, 59
SCALE = 20  # map units per degree of latitude, as in projection.ts
PIXELS_PER_UNIT = 2  # the image is drawn at twice the map size for sharp screens
LAT_PX = SCALE * PIXELS_PER_UNIT
LON_PX = LAT_PX * math.cos(math.radians(45))
WIDTH = round((EAST - WEST) * LON_PX)
HEIGHT = round((NORTH - SOUTH) * LAT_PX)

PAPER = (233, 218, 182)
SEA = (205, 203, 176)
LAND = (236, 220, 178)
INK = (92, 62, 34)
RIVER = (128, 140, 136)

source = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
root = Path(__file__).resolve().parent.parent
out = root / 'src' / 'assets' / 'basemap.webp'
decor_out = root / 'src' / 'ui' / 'map' / 'seaDecor.ts'


def project(lon, lat):
    return ((lon - WEST) * LON_PX, (NORTH - lat) * LAT_PX)


def features(name):
    data = json.loads((source / f'{name}.geojson').read_text())
    return [f['geometry'] for f in data['features'] if f['geometry']]


def rings(geometry):
    polygons = [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
    return [polygon[0] for polygon in polygons]


def lines(geometry):
    return [geometry['coordinates']] if geometry['type'] == 'LineString' else geometry['coordinates']


def land_mask():
    mask = Image.new('L', (WIDTH, HEIGHT), 0)
    draw = ImageDraw.Draw(mask)
    for geometry in features('ne_50m_land'):
        for ring in rings(geometry):
            draw.polygon([project(lon, lat) for lon, lat in ring], fill=255)
    for geometry in features('ne_50m_lakes'):
        for ring in rings(geometry):
            draw.polygon([project(lon, lat) for lon, lat in ring], fill=0)
    return mask


def relief():
    """Shaded relief cropped to the map and stretched to its projection."""
    raster = Image.open(source / 'SR_50M.tif').convert('L')
    w, h = raster.size
    box = (
        round((WEST + 180) / 360 * w),
        round((90 - NORTH) / 180 * h),
        round((EAST + 180) / 360 * w),
        round((90 - SOUTH) / 180 * h),
    )
    return raster.crop(box).resize((WIDTH, HEIGHT), Image.LANCZOS)


def paper_noise(seed=7):
    """Soft blotchy paper grain, so flat colours look printed on old paper."""
    random.seed(seed)
    small = Image.new('L', (WIDTH // 8, HEIGHT // 8))
    small.putdata([random.randint(0, 255) for _ in range(small.width * small.height)])
    blotches = small.resize((WIDTH, HEIGHT), Image.BICUBIC).filter(ImageFilter.GaussianBlur(10))
    fine = Image.effect_noise((WIDTH, HEIGHT), 40).filter(ImageFilter.GaussianBlur(0.6))
    return ImageChops.blend(blotches, fine, 0.35)


def tint(gray, dark, light):
    """Map a grayscale image onto a two-colour ramp."""
    channels = [gray.point(lambda v, a=a, b=b: round(a + (b - a) * v / 255)) for a, b in zip(dark, light)]
    return Image.merge('RGB', channels)


def coast_ripples(mask):
    """The thin lines that old maps draw along the coast, fading out to sea."""
    layer = Image.new('L', (WIDTH, HEIGHT), 0)
    for blur, strength in ((3, 130), (7, 85), (13, 50)):
        grown = mask.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: 255 if v > 10 else 0)
        edge = grown.filter(ImageFilter.FIND_EDGES).point(lambda v, s=strength: s if v > 0 else 0)
        layer = ImageChops.lighter(layer, edge)
    return layer.filter(ImageFilter.GaussianBlur(0.5))


def vignette():
    """Edges of the sheet darken like handled paper."""
    small = Image.new('L', (200, 160))
    for y in range(160):
        for x in range(200):
            dx = (x - 100) / 100
            dy = (y - 80) / 80
            small.putpixel((x, y), round(255 * max(0, min(1, (dx * dx + dy * dy) ** 1.6 - 0.25))))
    return small.resize((WIDTH, HEIGHT), Image.BICUBIC)


def wave_spots(mask, step=34, seed=11):
    """Open-sea spots for the little animated wave marks, well away from any coast."""
    random.seed(seed)
    near_land = mask.filter(ImageFilter.GaussianBlur(14))
    spots = []
    for gy in range(step // 2, HEIGHT // PIXELS_PER_UNIT, step):
        for gx in range(step // 2, WIDTH // PIXELS_PER_UNIT, step):
            x = gx + random.uniform(-step / 3, step / 3)
            y = gy + random.uniform(-step / 3, step / 3)
            px, py = int(x * PIXELS_PER_UNIT), int(y * PIXELS_PER_UNIT)
            if not (20 < x < WIDTH / PIXELS_PER_UNIT - 20 and 20 < y < HEIGHT / PIXELS_PER_UNIT - 20):
                continue
            if near_land.getpixel((px, py)) == 0:
                spots.append((round(x), round(y)))
    lines = ',\n'.join(f'  {{ x: {x}, y: {y} }}' for x, y in spots)
    decor_out.write_text(
        '// Generated by scripts/build-basemap.py. Do not edit.\n\n'
        "import type { MapPoint } from './projection.ts'\n\n"
        '/** Open-sea spots, in map units, for the animated wave marks. */\n'
        f'export const WAVE_SPOTS: readonly MapPoint[] = [\n{lines},\n]\n'
    )
    print(f'{decor_out.name}: {len(spots)} wave spots')


def main():
    mask = land_mask()
    noise = paper_noise()

    sea = tint(noise, (172, 180, 160), (204, 206, 184))
    shade = relief().point(lambda v: round(100 + v * 155 / 255))
    land = ImageChops.multiply(tint(noise, (222, 204, 160), (242, 228, 190)), tint(shade, (120, 90, 60), (255, 255, 255)))

    base = Image.composite(land, sea, mask)
    base = Image.composite(Image.new('RGB', base.size, INK), base, coast_ripples(mask))

    draw = ImageDraw.Draw(base)
    for geometry in features('ne_50m_rivers_lake_centerlines'):
        for line in lines(geometry):
            draw.line([project(lon, lat) for lon, lat in line], fill=RIVER, width=1, joint='curve')
    for geometry in features('ne_50m_lakes'):
        for ring in rings(geometry):
            draw.polygon([project(lon, lat) for lon, lat in ring], outline=RIVER)

    sepia = Image.new('RGB', base.size, (110, 80, 45))
    base = Image.composite(sepia, base, vignette().point(lambda v: round(v * 0.35)))

    wave_spots(mask)
    out.parent.mkdir(parents=True, exist_ok=True)
    base.save(out, 'WEBP', quality=82, method=6)
    print(f'{out.name}: {WIDTH}x{HEIGHT}, {out.stat().st_size // 1024} KB')


main()
