"""Give the people in the tavern scenes legs, stools and livelier faces.

The tavern halls (src/ui/tavernScenes/<port>.svg) came from the Claude Design
boards with seated sailors drawn as torsos floating over the floor, and every
face as two dots and a nose. This pass edits the SVGs in place:

  * every seated figure gets a stool, breeches, stockings and shoes, drawn
    before the figure so the torso and the table in front cover their tops;
  * every face gets ears, brows, a mouth, a catch-light in each eye and a
    touch of colour in the cheeks;
  * every coat gets a row of buttons.

All 22 halls share one layout, so the seats are listed once below. The pass
is idempotent: a scene already marked `tv-polished` is skipped.

Run: python3 scripts/polish-tavern-figures.py
"""

import re
from pathlib import Path

SCENES = Path(__file__).resolve().parent.parent / 'src' / 'ui' / 'tavernScenes'
MARK = '<g class="tv-polished"/>'

# Torso centre x and torso bottom y of each seated figure, and the floor under it.
SEATS = {
    (300.0, 366.9): 452.0,
    (382.0, 366.9): 452.0,
    (112.0, 416.1): 532.0,
    (250.0, 416.1): 532.0,
    (980.0, 408.7): 520.0,
}

SHOE = '#1e140c'
STOCKING = '#d8ccb0'
STOOL = '#4a2e18'
STOOL_EDGE = '#2e1c0e'
BROW = '#2a1a0e'
LIP = '#7a3424'

TORSO = re.compile(
    r'<g class="tv-breathe" style="transform-origin: ([\d.]+)px ([\d.]+)px[^"]*">'
    r'<path d="M([\d.]+) ([\d.]+)Q[\d. ]+ ([\d.]+) ([\d.]+)H([\d.]+)Q[^"]*" fill="(#[0-9a-f]{6})"/>'
)

FACE = re.compile(
    r'<ellipse cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)" fill="(#[0-9a-f]{6})"/>'
    r'(<path d="M[\d. ]+A[^"]+" fill="#000" fill-opacity="\.14"/>)'
    r'<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="#1a1008"/>'
    r'<circle cx="([\d.]+)" cy="([\d.]+)" r="[\d.]+" fill="#1a1008"/>'
    r'(<path d="M[\d. ]+l[^"]+" stroke="#000" stroke-opacity="\.3"[^>]*/>)'
)


def f(n):
    return f'{n:.1f}'.rstrip('0').rstrip('.')


def darker(hex_colour, by=0.55):
    r, g, b = (int(hex_colour[i : i + 2], 16) for i in (1, 3, 5))
    return '#' + ''.join(f'{round(c * by):02x}' for c in (r, g, b))


def seat(cx, bottom, half, floor, coat):
    """Stool, breeches and stockings under a seated figure, feet on the floor."""
    knee = bottom + (floor - bottom) * 0.42
    leg = half * 0.34
    stool = half * 0.9
    parts = [
        f'<ellipse cx="{f(cx)}" cy="{f(floor)}" rx="{f(stool + 6)}" ry="4.5" fill="#000" fill-opacity=".22"/>',
        # stool: a seat under the coat's hem and three splayed legs
        f'<path d="M{f(cx - stool * 0.8)} {f(bottom)}L{f(cx - stool)} {f(floor)}" stroke="{STOOL_EDGE}" stroke-width="4" stroke-linecap="round"/>',
        f'<path d="M{f(cx + stool * 0.8)} {f(bottom)}L{f(cx + stool)} {f(floor)}" stroke="{STOOL_EDGE}" stroke-width="4" stroke-linecap="round"/>',
        f'<path d="M{f(cx)} {f(bottom)}V{f(floor - 3)}" stroke="{STOOL_EDGE}" stroke-width="3.4" stroke-linecap="round"/>',
        f'<rect x="{f(cx - stool)}" y="{f(bottom - 3)}" width="{f(stool * 2)}" height="6.5" rx="2" fill="{STOOL}"/>',
    ]
    breeches = darker(coat, 0.7)
    for side in (-1, 1):
        x = cx + side * half * 0.36
        parts += [
            # stocking down to the shoe, then the breeches over the knee
            f'<path d="M{f(x)} {f(knee)}L{f(x + side * 1.5)} {f(floor - 4)}" stroke="{STOCKING}" stroke-width="{f(leg * 0.8)}" stroke-linecap="round"/>',
            f'<path d="M{f(x)} {f(bottom - 1)}V{f(knee + 2)}" stroke="{breeches}" stroke-width="{f(leg)}" stroke-linecap="round"/>',
            f'<path d="M{f(x - leg / 2)} {f(knee + 2)}h{f(leg)}" stroke="#000" stroke-opacity=".25" stroke-width="1.4"/>',
            f'<ellipse cx="{f(x + side * 2.5)}" cy="{f(floor - 2.5)}" rx="{f(leg * 0.62)}" ry="3.6" fill="{SHOE}"/>',
            f'<circle cx="{f(x + side * 2.5)}" cy="{f(floor - 4.2)}" r="1.2" fill="#c9a24a"/>',
        ]
    return '<g class="tv-seat">' + ''.join(parts) + '</g>'


def buttons(cx, top, bottom):
    span = bottom - top
    dots = ''.join(
        f'<circle cx="{f(cx)}" cy="{f(top + span * k)}" r="1.3" fill="#c9a24a" stroke="#5a3c14" stroke-width=".4"/>'
        for k in (0.38, 0.58, 0.78)
    )
    return dots + f'<path d="M{f(cx)} {f(top + span * 0.3)}V{f(bottom)}" stroke="#000" stroke-opacity=".18" stroke-width="1"/>'


def polish_torsos(svg):
    def add(match):
        cx = float(match[1])
        x0, bottom, top, x_right = float(match[3]), float(match[4]), float(match[6]), float(match[7])
        coat = match[8]
        half = cx - x0
        floor = SEATS.get((cx, bottom))
        before = seat(cx, bottom, half, floor, coat) if floor else ''
        # buttons sit on the coat, under the collar, arms and head drawn later in the group;
        # the drinker in the foreground turns his back to us
        if x_right - cx > 6 and bottom < 552:
            return before + match[0] + buttons(cx, top, bottom)
        return before + match[0]

    return TORSO.sub(add, svg)


def polish_faces(svg):
    def add(match):
        cx, cy, rx, ry, skin = float(match[1]), float(match[2]), float(match[3]), float(match[4]), match[5]
        ex1, ey, er, ex2 = float(match[7]), float(match[8]), float(match[9]), float(match[10])
        mid = (ex1 + ex2) / 2 + 0.6
        ears = ''.join(
            f'<ellipse cx="{f(cx + side * rx * 0.97)}" cy="{f(cy + ry * 0.08)}" rx="{f(rx * 0.2)}" ry="{f(ry * 0.27)}" fill="{skin}" stroke="#000" stroke-opacity=".18" stroke-width=".6"/>'
            for side in (-1, 1)
        )
        head = match[0][: match.start(6) - match.start(0)]
        cheeks = ''.join(
            f'<ellipse cx="{f(x)}" cy="{f(ey + ry * 0.33)}" rx="{f(rx * 0.2)}" ry="{f(ry * 0.11)}" fill="#c0503a" fill-opacity=".2"/>'
            for x in (ex1 - 1, ex2 + 1)
        )
        eyes = ''.join(
            f'<circle cx="{f(x)}" cy="{f(ey)}" r="{f(er)}" fill="#1a1008"/>'
            f'<circle cx="{f(x + er * 0.35)}" cy="{f(ey - er * 0.35)}" r="{f(er * 0.36)}" fill="#fff6e0"/>'
            for x in (ex1, ex2)
        )
        brows = ''.join(
            f'<path d="M{f(x - 2.6)} {f(ey - er - 2.6)}q2.6 -1.7 5.2 -.2" stroke="{BROW}" stroke-width="1.25" stroke-linecap="round" fill="none"/>'
            for x in (ex1, ex2)
        )
        mouth = (
            f'<path d="M{f(mid - 3.6)} {f(cy + ry * 0.5)}q3.6 2.3 7.2 0" stroke="{LIP}" '
            f'stroke-width="1.3" stroke-linecap="round" fill="none"/>'
        )
        return ears + head + match[6] + cheeks + eyes + brows + match[11] + mouth

    return FACE.sub(add, svg)


def main():
    for path in sorted(SCENES.glob('*.svg')):
        svg = path.read_text()
        if MARK in svg:
            continue
        faces = len(FACE.findall(svg))
        polished = polish_faces(polish_torsos(svg))
        seats = polished.count('class="tv-seat"')
        polished = polished.replace('</defs>', '</defs>' + MARK, 1)
        path.write_text(polished)
        print(f'{path.name}: {seats} seats, {faces} faces')


if __name__ == '__main__':
    main()
