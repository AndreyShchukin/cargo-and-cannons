"""
Renders the parchment-style base of the world map (paper, sea, land tinted
by shaded relief, coast ripples, rivers, lakes) in Mercator's projection,
and cuts it into tiles so a phone only loads the part on screen:

  public/map/overview.webp      the whole sheet, half a pixel per map unit
  public/map/1/<col>-<row>.webp tiles of 512 px, one pixel per map unit
  public/map/2/<col>-<row>.webp tiles of 512 px, two pixels per map unit

Vector layers (coastline, routes, ports, labels) are drawn over it in SVG.
It also writes the open-sea spots for the wave marks to src/ui/map/seaDecor.ts.

Sources, all Natural Earth 1:50m (public domain, https://www.naturalearthdata.com):
  geojson from https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
    ne_50m_land, ne_50m_lakes, ne_50m_rivers_lake_centerlines
  raster SR_50M.tif from https://naturalearth.s3.amazonaws.com/50m_raster/SR_50M.zip

Usage (needs Pillow and numpy):
  python3 scripts/build-basemap.py <folder with the .geojson files and SR_50M.tif>

Keep the bounds and the scale in step with src/ui/map/projection.ts, and the
tile sizes with src/ui/map/basemap.ts.
"""

import json
import math
import random
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None

WEST, EAST, SOUTH, NORTH = -180, 180, -58, 72
LON_SCALE = 20 * math.cos(math.radians(45))  # map units per degree of longitude, as in projection.ts
PIXELS_PER_UNIT = 2  # the finest level is drawn at twice the map size for sharp screens
TILE = 512
LEVELS = (1, 2)  # pixels per map unit of the tiled levels
OVERVIEW = 0.5  # pixels per map unit of the single picture of the whole sheet


def mercator(lat):
    return math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def inverse_mercator(stretched):
    return math.degrees(2 * math.atan(math.exp(math.radians(stretched))) - math.pi / 2)


TOP = mercator(NORTH)
MAP_WIDTH = round((EAST - WEST) * LON_SCALE)
MAP_HEIGHT = round((TOP - mercator(SOUTH)) * LON_SCALE)
WIDTH = MAP_WIDTH * PIXELS_PER_UNIT
HEIGHT = MAP_HEIGHT * PIXELS_PER_UNIT

PAPER = (233, 218, 182)
INK = (92, 62, 34)
RIVER = (128, 140, 136)

source = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
root = Path(__file__).resolve().parent.parent
out_dir = root / 'public' / 'map'
decor_out = root / 'src' / 'ui' / 'map' / 'seaDecor.ts'


def project(lon, lat):
    lat = max(-85, min(85, lat))
    return ((lon - WEST) * LON_SCALE * PIXELS_PER_UNIT, (TOP - mercator(lat)) * LON_SCALE * PIXELS_PER_UNIT)


def features(name):
    data = json.loads((source / f'{name}.geojson').read_text())
    return [f['geometry'] for f in data['features'] if f['geometry']]


def rings(geometry):
    polygons = [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
    return [polygon[0] for polygon in polygons]


def holes(geometry):
    """Inland seas cut out of the land, such as the Caspian."""
    polygons = [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
    return [hole for polygon in polygons for hole in polygon[1:]]


def lines(geometry):
    return [geometry['coordinates']] if geometry['type'] == 'LineString' else geometry['coordinates']


def land_mask():
    mask = Image.new('L', (WIDTH, HEIGHT), 0)
    draw = ImageDraw.Draw(mask)
    for geometry in features('ne_50m_land'):
        for ring in rings(geometry):
            draw.polygon([project(lon, lat) for lon, lat in ring], fill=255)
    for geometry in features('ne_50m_land'):
        for ring in holes(geometry):
            draw.polygon([project(lon, lat) for lon, lat in ring], fill=0)
    for geometry in features('ne_50m_lakes'):
        for ring in rings(geometry):
            draw.polygon([project(lon, lat) for lon, lat in ring], fill=0)
    return mask


def relief():
    """Shaded relief, from its plain latitude-longitude grid onto Mercator's stretched rows."""
    raster = Image.open(source / 'SR_50M.tif').convert('L')
    w, h = raster.size
    raster = raster.resize((WIDTH, h), Image.LANCZOS)
    grid = np.asarray(raster, dtype=np.float32)
    rows = np.arange(HEIGHT) + 0.5
    lats = np.array([inverse_mercator(TOP - y / PIXELS_PER_UNIT / LON_SCALE) for y in rows])
    src = np.clip((90 - lats) / 180 * h - 0.5, 0, h - 1.001)
    low = np.floor(src).astype(int)
    weight = (src - low)[:, None]
    shaded = grid[low] * (1 - weight) + grid[low + 1] * weight
    return Image.fromarray(shaded.astype(np.uint8))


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
    small = Image.new('L', (400, 200))
    for y in range(200):
        for x in range(400):
            dx = (x - 200) / 200
            dy = (y - 100) / 100
            small.putpixel((x, y), round(255 * max(0, min(1, (dx * dx + dy * dy) ** 2.4 - 0.3))))
    return small.resize((WIDTH, HEIGHT), Image.BICUBIC)


def wave_spots(mask, step=34, seed=11):
    """Open-sea spots for the little animated wave marks, well away from any coast."""
    random.seed(seed)
    near_land = mask.resize((MAP_WIDTH, MAP_HEIGHT), Image.BILINEAR).filter(ImageFilter.GaussianBlur(7))
    spots = []
    for gy in range(step // 2, MAP_HEIGHT, step):
        for gx in range(step // 2, MAP_WIDTH, step):
            x = gx + random.uniform(-step / 3, step / 3)
            y = gy + random.uniform(-step / 3, step / 3)
            if not (20 < x < MAP_WIDTH - 20 and 20 < y < MAP_HEIGHT - 20):
                continue
            if near_land.getpixel((int(x), int(y))) == 0:
                spots.append((round(x), round(y)))
    numbers = ','.join(f'{x},{y}' for x, y in spots)
    decor_out.write_text(
        '// Generated by scripts/build-basemap.py. Do not edit.\n\n'
        "import type { MapPoint } from './projection.ts'\n\n"
        '/** Open-sea spots for the animated wave marks, as x, y pairs in map units. */\n'
        f'const PAIRS = [{numbers}]\n\n'
        'export const WAVE_SPOTS: readonly MapPoint[] = Array.from({ length: PAIRS.length / 2 }, (_, i) => ({\n'
        '  x: PAIRS[i * 2] ?? 0,\n'
        '  y: PAIRS[i * 2 + 1] ?? 0,\n'
        '}))\n'
    )
    print(f'{decor_out.name}: {len(spots)} wave spots')


def save_tiles(image, level):
    folder = out_dir / str(level)
    folder.mkdir(parents=True)
    cols = math.ceil(image.width / TILE)
    rows = math.ceil(image.height / TILE)
    total = 0
    for row in range(rows):
        for col in range(cols):
            box = (col * TILE, row * TILE, min(image.width, (col + 1) * TILE), min(image.height, (row + 1) * TILE))
            path = folder / f'{col}-{row}.webp'
            image.crop(box).save(path, 'WEBP', quality=80, method=6)
            total += path.stat().st_size
    print(f'level {level}: {cols}x{rows} tiles, {total // 1024} KB')


def main():
    mask = land_mask()
    noise = paper_noise()

    sea = tint(noise, (172, 180, 160), (204, 206, 184))
    shade = relief().point(lambda v: round(100 + v * 155 / 255))
    land = ImageChops.multiply(tint(noise, (222, 204, 160), (242, 228, 190)), tint(shade, (120, 90, 60), (255, 255, 255)))
    del shade, noise

    base = Image.composite(land, sea, mask)
    del land, sea
    base = Image.composite(Image.new('RGB', base.size, INK), base, coast_ripples(mask))

    draw = ImageDraw.Draw(base)
    for geometry in features('ne_50m_rivers_lake_centerlines'):
        for line in lines(geometry):
            draw.line([project(lon, lat) for lon, lat in line], fill=RIVER, width=1, joint='curve')
    for geometry in features('ne_50m_lakes'):
        for ring in rings(geometry):
            draw.polygon([project(lon, lat) for lon, lat in ring], outline=RIVER)
    for geometry in features('ne_50m_land'):
        for ring in rings(geometry) + holes(geometry):
            draw.polygon([project(lon, lat) for lon, lat in ring], outline=INK)

    sepia = Image.new('RGB', base.size, (110, 80, 45))
    base = Image.composite(sepia, base, vignette().point(lambda v: round(v * 0.35)))

    wave_spots(mask)
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
    for level in LEVELS:
        size = (MAP_WIDTH * level, MAP_HEIGHT * level)
        save_tiles(base if size == base.size else base.resize(size, Image.LANCZOS), level)
    overview = base.resize((round(MAP_WIDTH * OVERVIEW), round(MAP_HEIGHT * OVERVIEW)), Image.LANCZOS)
    overview.save(out_dir / 'overview.webp', 'WEBP', quality=80, method=6)
    print(f'overview: {overview.width}x{overview.height}, {(out_dir / "overview.webp").stat().st_size // 1024} KB')


main()
