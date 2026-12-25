import { darker, lighter, line, oval, shape } from '../../people/figure.ts'

/**
 * The common things of the yard pictures: barrels, sacks, hearths, looms' timber. Everything is
 * drawn by our own code as SVG markup, lit from the left like the harbours and tavern halls.
 */

export const WOOD = '#8a5a34'
export const DARK_WOOD = '#4e321c'
export const PALE_WOOD = '#b98a58'
export const IRON = '#3e3a38'
export const COPPER = '#b0673a'
export const BRASS = '#d0a048'
export const LINEN = '#e9dec4'
export const CLAY = '#b0673f'
export const BRICK = '#9c5f45'
export const STONE = '#b9ab90'
const INK = '#1a0e06'

/** Colours that run across round and flat things; the same everywhere, so pictures can share them. */
export const YARD_DEFS = `<defs>
<linearGradient id="yd-round" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${INK}" stop-opacity=".28"/><stop offset=".28" stop-color="#fff2d0" stop-opacity=".3"/><stop offset=".55" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity=".5"/></linearGradient>
<linearGradient id="yd-down" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2d0" stop-opacity=".16"/><stop offset="1" stop-color="${INK}" stop-opacity=".4"/></linearGradient>
<linearGradient id="yd-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff2d0" stop-opacity=".14"/><stop offset=".5" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity=".34"/></linearGradient>
<linearGradient id="yd-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}" stop-opacity=".62"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></linearGradient>
<linearGradient id="yd-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9d2dc"/><stop offset="1" stop-color="#f3e7c8"/></linearGradient>
<linearGradient id="yd-beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c4" stop-opacity=".5"/><stop offset="1" stop-color="#fff0c4" stop-opacity="0"/></linearGradient>
<radialGradient id="yd-glow"><stop offset="0" stop-color="#ffc766" stop-opacity=".75"/><stop offset=".45" stop-color="#ff9a3c" stop-opacity=".28"/><stop offset="1" stop-color="#ff8a2c" stop-opacity="0"/></radialGradient>
<radialGradient id="yd-shadow"><stop offset="0" stop-color="${INK}" stop-opacity=".5"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></radialGradient>
<pattern id="yd-bricks" width="16" height="8" patternUnits="userSpaceOnUse"><path d="M0 .5H16M0 4.5H16M4 .5V4.5M12 4.5V8" stroke="${INK}" stroke-opacity=".3" stroke-width=".9" fill="none"/><path d="M0 1.4H16M0 5.4H16" stroke="#fff" stroke-opacity=".08" stroke-width=".7"/></pattern>
<pattern id="yd-stones" width="34" height="18" patternUnits="userSpaceOnUse"><path d="M0 .5H34M0 9.5H34M10 .5V9.5M27 9.5V18" stroke="${INK}" stroke-opacity=".22" stroke-width="1" fill="none"/></pattern>
<pattern id="yd-planks" width="18" height="200" patternUnits="userSpaceOnUse"><path d="M.6 0V200" stroke="${INK}" stroke-opacity=".4" stroke-width="1.1"/><path d="M2 0V200" stroke="#fff" stroke-opacity=".07"/><path d="M7 20V90M12 100V170" stroke="${INK}" stroke-opacity=".12"/></pattern>
</defs>`

type Box = readonly [x: number, y: number, w: number, h: number]

export const at = (x: number, y: number, art: string, scale = 1, turn = 0): string =>
  `<g transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ''}${scale === 1 ? '' : ` scale(${scale})`}">${art}</g>`

export const box = ([x, y, w, h]: Box, fill: string, extra = ''): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`

/** The soft shade under a thing standing at (x, y). */
export const shadow = (x: number, y: number, half: number): string =>
  oval(x, y, half, Math.max(2.5, half * 0.16), 'url(#yd-shadow)')

/** A shape in its own colour with one of the shared shades over it. */
export const lit = (d: string, fill: string, shade: 'round' | 'down' | 'side' = 'side'): string =>
  shape(d, fill) + shape(d, `url(#yd-${shade})`)

const litBox = (b: Box, fill: string, shade: 'round' | 'down' | 'side' = 'side'): string =>
  box(b, fill) + box(b, `url(#yd-${shade})`)

export const plank = litBox

export type Wall = 'brick' | 'stone' | 'plaster' | 'planks'

const WALL_MARKS: Record<Wall, string | undefined> = {
  brick: 'yd-bricks',
  stone: 'yd-stones',
  plaster: undefined,
  planks: 'yd-planks',
}

/** Every inside view is drawn on this canvas; the back wall meets the floor at FLOOR. */
export const ROOM_WIDTH = 360
export const ROOM_HEIGHT = 220
export const FLOOR = 160

export type RoomLook = { wall: Wall; color: string; floor?: string; hasBeams?: boolean }

/** The bare room: back wall, ceiling beams, floor. */
export const room = ({ wall, color, floor = '#8d7452', hasBeams = true }: RoomLook): string => {
  const marks = WALL_MARKS[wall]
  const joints = [-90, 0, 60, 120, 180, 240, 300, 360, 450]
    .map((x) => `M${180 + (x - 180) * 0.72} ${FLOOR}L${x} 220`)
    .join('')
  return (
    box([0, 0, ROOM_WIDTH, FLOOR], color) +
    (marks ? box([0, 0, ROOM_WIDTH, FLOOR], `url(#${marks})`) : '') +
    box([0, 0, ROOM_WIDTH, FLOOR], 'url(#yd-side)') +
    box([0, FLOOR, ROOM_WIDTH, 60], floor) +
    line(joints + 'M0 171H360M0 188H360', INK, 1, 'opacity=".22"') +
    box([0, FLOOR, ROOM_WIDTH, 14], 'url(#yd-lid)', 'opacity=".55"') +
    box([0, FLOOR - 5, ROOM_WIDTH, 5], darker(color, 0.45)) +
    (hasBeams
      ? box([0, 0, ROOM_WIDTH, 13], DARK_WOOD) +
        [30, 105, 180, 255, 330].map((x) => box([x - 7, 0, 14, 20], darker(DARK_WOOD, 0.35))).join('')
      : '') +
    box([0, 13, ROOM_WIDTH, 34], 'url(#yd-lid)', 'opacity=".6"')
  )
}

/** A window with the sky in it and its light falling into the room. */
export const windowLight = (x: number, y: number, w = 40, h = 50): string =>
  shape(`M${x} ${y + h}L${x + w} ${y + h}L${x + w + 62} 214H${x + 26}Z`, 'url(#yd-beam)') +
  box([x - 4, y - 4, w + 8, h + 8], DARK_WOOD) +
  box([x, y, w, h], 'url(#yd-sky)') +
  line(`M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.45}H${x + w}`, DARK_WOOD, 2.6) +
  box([x - 7, y + h + 3, w + 14, 5], PALE_WOOD)

export const barrel = (x: number, y: number, w: number, h: number, color = WOOD): string => {
  const l = x - w / 2
  const r = x + w / 2
  const body = `M${l + w * 0.1} ${y - h}H${r - w * 0.1}Q${r + w * 0.07} ${y - h / 2} ${r - w * 0.1} ${y}H${l + w * 0.1}Q${l - w * 0.07} ${y - h / 2} ${l + w * 0.1} ${y}Z`
  const hoop = (t: number) => `M${l + w * 0.03} ${y - h * t}Q${x} ${y - h * t + 3} ${r - w * 0.03} ${y - h * t}`
  return (
    shadow(x, y, w * 0.72) +
    lit(body, color, 'round') +
    line([0.28, 0.44, 0.6, 0.76].map((t) => `M${l + w * t} ${y - h + 1}V${y - 1}`).join(''), INK, 0.8, 'opacity=".35"') +
    line(hoop(0.2) + hoop(0.8), IRON, 2.4) +
    oval(x, y - h, w * 0.4, w * 0.09, darker(color, 0.3)) +
    oval(x, y - h, w * 0.33, w * 0.06, lighter(color, 0.12))
  )
}

/** A cask lying on its side, its head toward the viewer. */
export const cask = (x: number, y: number, r: number, color = WOOD): string =>
  oval(x, y, r, r, darker(color, 0.35)) +
  oval(x, y, r * 0.93, r * 0.93, IRON) +
  oval(x, y, r * 0.84, r * 0.84, lighter(color, 0.12)) +
  line([-0.5, -0.17, 0.17, 0.5].map((t) => `M${x + r * t} ${y - r * Math.sqrt(0.7 - t * t)}V${y + r * Math.sqrt(0.7 - t * t)}`).join(''), INK, 0.8, 'opacity=".4"') +
  oval(x, y, r * 0.84, r * 0.84, 'url(#yd-side)')

export const sack = (x: number, y: number, s = 1, color = '#c9b083', filling?: string): string =>
  at(
    x,
    y,
    shadow(0, 0, 17) +
      lit('M-13 0C-18 -10 -14 -24 -8 -28H8C14 -24 18 -10 13 0Z', color, 'round') +
      (filling
        ? oval(0, -28, 9.5, 4, darker(color, 0.25)) + shape('M-8 -28Q0 -38 8 -28Q0 -24 -8 -28Z', filling)
        : lit('M-7 -27L-9 -35Q0 -31 9 -35L7 -27Q0 -24 -7 -27Z', color) + line('M-7 -27Q0 -24 7 -27', darker(color, 0.5), 1.6)) +
      line('M-8 -20Q-10 -10 -7 -3M6 -18Q9 -9 7 -3', darker(color, 0.45), 1, 'opacity=".5"'),
    s,
  )

export const crate = (x: number, y: number, w: number, h: number, color = PALE_WOOD): string =>
  shadow(x + w / 2, y, w * 0.62) +
  litBox([x, y - h, w, h], color) +
  line(`M${x} ${y - h * 0.66}H${x + w}M${x} ${y - h * 0.33}H${x + w}`, INK, 1, 'opacity=".4"') +
  box([x, y - h, w * 0.13, h], darker(color, 0.2)) +
  box([x + w * 0.87, y - h, w * 0.13, h], darker(color, 0.35)) +
  line(`M${x} ${y - h}H${x + w}`, lighter(color, 0.4), 1.4)

export const jar = (x: number, y: number, s = 1, color = CLAY): string =>
  at(
    x,
    y,
    shadow(0, 0, 12) +
      lit('M-6 0C-14 -8 -13 -22 -5 -27V-32H5V-27C13 -22 14 -8 6 0Z', color, 'round') +
      oval(0, -32, 6.5, 2, darker(color, 0.45)) +
      line('M-10 -17Q0 -14 10 -17', darker(color, 0.4), 1, 'opacity=".6"'),
    s,
  )

export const logs = (x: number, y: number, s = 1): string => {
  const end = (cx: number, cy: number) =>
    oval(cx, cy, 7.5, 7, darker(WOOD, 0.45)) +
    oval(cx, cy, 6, 5.6, '#c79a66') +
    `<circle cx="${cx}" cy="${cy}" r="3" fill="none" stroke="#8a5a34" stroke-width="1"/>`
  return at(
    x,
    y,
    shadow(0, 0, 32) + [-22, -7, 8, 23].map((cx) => end(cx, -7)).join('') + [-14, 1, 16].map((cx) => end(cx, -20)).join('') + [-6, 9].map((cx) => end(cx, -33)).join(''),
    s,
  )
}

/** Flames that dance while the workshop runs. */
export const fire = (x: number, y: number, w: number, h: number): string =>
  oval(x, y - h * 0.3, w * 1.5, h * 1.5, 'url(#yd-glow)') +
  `<g class="yard-flame">${shape(`M${x - w / 2} ${y}C${x - w * 0.62} ${y - h * 0.5} ${x - w * 0.3} ${y - h * 0.55} ${x - w * 0.24} ${y - h * 0.9}C${x - w * 0.1} ${y - h * 0.7} ${x} ${y - h * 0.75} ${x + w * 0.06} ${y - h * 1.1}C${x + w * 0.2} ${y - h * 0.8} ${x + w * 0.62} ${y - h * 0.5} ${x + w / 2} ${y}Z`, '#d9702a')}${shape(`M${x - w * 0.3} ${y}C${x - w * 0.36} ${y - h * 0.35} ${x - w * 0.1} ${y - h * 0.4} ${x} ${y - h * 0.7}C${x + w * 0.12} ${y - h * 0.45} ${x + w * 0.36} ${y - h * 0.3} ${x + w * 0.3} ${y}Z`, '#f6c458')}</g>`

/** A hearth of brick or stone with a fire in its arched mouth. */
export const hearth = (x: number, y: number, w: number, h: number, color = BRICK): string => {
  const m = w * 0.26
  const top = y - h * 0.62
  return (
    shadow(x + w / 2, y, w * 0.62) +
    box([x, y - h, w, h], color) +
    box([x, y - h, w, h], 'url(#yd-bricks)') +
    box([x, y - h, w, h], 'url(#yd-side)') +
    shape(`M${x + m} ${y}V${top + 6}Q${x + w / 2} ${top - 12} ${x + w - m} ${top + 6}V${y}Z`, '#22130a') +
    line(`M${x + m} ${top + 6}Q${x + w / 2} ${top - 12} ${x + w - m} ${top + 6}`, darker(color, 0.45), 3.4) +
    fire(x + w / 2, y - 1, w * 0.36, h * 0.46)
  )
}

/** A wide open pan or cauldron, full to the brim. */
export const cauldron = (x: number, y: number, w: number, h: number, color: string, filling: string): string =>
  lit(`M${x - w / 2} ${y}C${x - w / 2} ${y + h * 0.7} ${x - w * 0.3} ${y + h} ${x} ${y + h}C${x + w * 0.3} ${y + h} ${x + w / 2} ${y + h * 0.7} ${x + w / 2} ${y}Z`, color, 'round') +
  oval(x, y, w / 2 + 2, w * 0.1 + 1.5, darker(color, 0.4)) +
  oval(x, y, w / 2 - 2, w * 0.1 - 1, filling) +
  line(`M${x - w * 0.3} ${y - 1}Q${x - w * 0.1} ${y - 4} ${x + w * 0.08} ${y - 1}M${x} ${y + 3}Q${x + w * 0.16} ${y} ${x + w * 0.3} ${y + 2}`, lighter(filling, 0.5), 1.4, 'opacity=".6"')

/** An open tub of staves. */
export const tub = (x: number, y: number, w: number, h: number, filling: string, color = WOOD): string => {
  const d = `M${x - w / 2} ${y - h}H${x + w / 2}L${x + w * 0.43} ${y}H${x - w * 0.43}Z`
  return (
    shadow(x, y, w * 0.6) +
    lit(d, color, 'round') +
    line([-0.3, -0.15, 0, 0.15, 0.3].map((t) => `M${x + w * t} ${y - h}L${x + w * t * 0.88} ${y}`).join(''), INK, 0.8, 'opacity=".35"') +
    line(`M${x - w * 0.485} ${y - h * 0.78}Q${x} ${y - h * 0.7} ${x + w * 0.485} ${y - h * 0.78}M${x - w * 0.445} ${y - h * 0.22}Q${x} ${y - h * 0.14} ${x + w * 0.445} ${y - h * 0.22}`, IRON, 2.4) +
    oval(x, y - h, w / 2, w * 0.1, darker(color, 0.3)) +
    oval(x, y - h, w / 2 - 3, w * 0.1 - 2, filling)
  )
}

/** Two or three puffs that rise while the workshop runs. */
export const steam = (x: number, y: number, s = 1): string =>
  [
    [0, 0, 8, ''],
    [9, -9, 6.5, ' yard-late'],
    [-7, -13, 5.5, ' yard-later'],
  ]
    .map(([dx, dy, r, late]) => `<circle class="yard-steam${late}" cx="${x + Number(dx) * s}" cy="${y + Number(dy) * s}" r="${Number(r) * s}" fill="#f4ecd8" fill-opacity=".55"/>`)
    .join('')

export const drip = (x: number, y: number, color: string): string =>
  `<circle class="yard-drip" cx="${x}" cy="${y}" r="1.8" fill="${color}"/>`

export const shelf = (x: number, y: number, w: number): string =>
  box([x + 6, y + 4, 4, 9], DARK_WOOD) +
  box([x + w - 10, y + 4, 4, 9], DARK_WOOD) +
  plank([x, y, w, 5], WOOD) +
  box([x, y + 5, w, 3], INK, 'opacity=".22"')

export const table = (x: number, y: number, w: number, h: number, color = WOOD): string =>
  oval(x + w / 2, y, w * 0.56, 5, 'url(#yd-shadow)') +
  box([x + 6, y - h + 6, 7, h - 6], darker(color, 0.35)) +
  box([x + w - 13, y - h + 6, 7, h - 6], darker(color, 0.45)) +
  plank([x, y - h, w, 8], color) +
  line(`M${x} ${y - h}H${x + w}`, lighter(color, 0.4), 1.6)

export const post = (x: number, top: number, bottom: number, w = 9, color = WOOD): string =>
  litBox([x - w / 2, top, w, bottom - top], color, 'round')

/** A length of cloth hanging in folds from a line or a beam. */
export const drape = (x: number, y: number, w: number, h: number, color: string): string => {
  const d = `M${x} ${y}H${x + w}V${y + h - 4}Q${x + w * 0.85} ${y + h + 3} ${x + w * 0.7} ${y + h - 2}T${x + w * 0.35} ${y + h - 1}T${x} ${y + h - 3}Z`
  return (
    lit(d, color) +
    [0.2, 0.46, 0.74].map((t) => box([x + w * t, y, w * 0.1, h - 3], INK, 'opacity=".16"')).join('') +
    [0.32, 0.6].map((t) => box([x + w * t, y, w * 0.06, h - 3], '#fff4d8', 'opacity=".2"')).join('')
  )
}

/** A bolt of cloth rolled up, its end toward the viewer. */
export const bolt = (x: number, y: number, length: number, r: number, color: string): string =>
  lit(`M${x} ${y - r}H${x + length}A${r * 0.5} ${r} 0 0 1 ${x + length} ${y + r}H${x}Z`, color, 'down') +
  oval(x, y, r * 0.5, r, darker(color, 0.2)) +
  oval(x, y, r * 0.24, r * 0.5, lighter(color, 0.3))

export const lantern = (x: number, y: number): string =>
  line(`M${x} 0V${y}`, INK, 1.4) +
  oval(x, y + 9, 26, 24, 'url(#yd-glow)', 'opacity=".7"') +
  shape(`M${x - 6} ${y}H${x + 6}L${x + 7} ${y + 16}H${x - 7}Z`, '#f3c65e') +
  line(`M${x - 6} ${y}H${x + 6}L${x + 7} ${y + 16}H${x - 7}ZM${x} ${y}V${y + 16}`, IRON, 1.8)
