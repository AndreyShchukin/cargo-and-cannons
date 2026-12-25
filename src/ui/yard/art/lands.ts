import type { PortId } from '../../../data/ports.ts'
import { MANORS } from '../../../data/realEstate.ts'
import { darker, lighter, line, oval, shape } from '../../people/figure.ts'
import { at, box, crate, DARK_WOOD, lit, PALE_WOOD, plank, sack, shadow, WOOD } from './things.ts'

/** The land outside the gates, on its own canvas: a slope under the open sky. */
export const LAND_WIDTH = 300
export const LAND_HEIGHT = 180

type ManorGood = (typeof MANORS)[PortId]['good']

const SLOPE = 'M0 180V86C44 58 96 46 150 48S258 60 300 84V180Z'

const slope = (grass: string): string =>
  shape(SLOPE, grass) +
  shape(SLOPE, 'url(#yd-down)') +
  line('M0 86C44 58 96 46 150 48S258 60 300 84', lighter(grass, 0.35), 2, 'opacity=".6"')

/** The same plant set out in rows that grow toward the viewer. */
const rows = (soil: string, plant: string, gap = 26): string =>
  [
    [94, 0.5],
    [112, 0.66],
    [134, 0.84],
    [162, 1.05],
  ]
    .map(([y = 0, s = 1], row) => {
      const step = gap * s
      const count = Math.ceil(300 / step) + 1
      return (
        line(`M0 ${y + 1}H300`, soil, 6 * s, 'opacity=".75"') +
        Array.from({ length: count }, (_, i) => at(Math.round((i + (row % 2) * 0.5) * step), y, plant, s)).join('')
      )
    })
    .join('')

const farmhouse = (x: number, y: number, s = 1, roof = '#a5573a', wall = '#e6d6b2'): string =>
  at(
    x,
    y,
    shadow(0, 0, 44) +
      plank([-34, -30, 68, 30], wall) +
      lit('M-40 -28L-26 -50H26L40 -28Z', roof, 'down') +
      plank([14, -60, 9, 16], darker(roof, 0.2)) +
      box([-6, -19, 12, 19], DARK_WOOD) +
      box([-26, -21, 11, 10], '#3a4650') +
      box([15, -21, 11, 10], '#3a4650') +
      line('M-20.5 -21V-11M20.5 -21V-11', wall, 1.4),
    s,
  )

const hut = (x: number, y: number, s = 1): string =>
  at(
    x,
    y,
    shadow(0, 0, 36) +
      plank([-26, -24, 52, 24], '#b79660') +
      line('M-18 -24V0M-9 -24V0M9 -24V0M18 -24V0', '#6a4d28', 1.2, 'opacity=".6"') +
      box([-6, -18, 12, 18], '#3a2616') +
      lit('M-38 -20L-8 -50H8L38 -20Z', '#c0a062', 'down') +
      line('M-28 -20L-6 -48M-14 -20L-2 -48M0 -20V-49M14 -20L2 -48M28 -20L6 -48', '#7a6030', 1.1, 'opacity=".55"'),
    s,
  )

const bush = (leaf: string, dots?: string): string =>
  oval(0, 0, 11, 2.6, 'url(#yd-shadow)') +
  line('M0 0V-7', '#4a3420', 2.4) +
  oval(0, -13, 10.5, 9.5, darker(leaf, 0.25)) +
  oval(-2, -15, 8.5, 7.5, leaf) +
  oval(-4, -17.5, 4, 3, lighter(leaf, 0.3), 'opacity=".7"') +
  (dots ? [[-6, -11], [1, -15], [5, -9], [-1, -8], [6, -16]].map(([x = 0, y = 0]) => oval(x, y, 1.8, 1.8, dots)).join('') : '')

const tree = (leaf: string, dots?: string): string => line('M0 0V-22', '#5a3f26', 3.4) + at(0, -14, bush(leaf, dots), 1.25)

const vine =
  line('M0 0V-24', '#6a4a2a', 2.4) +
  line('M-13 -21H13', '#7a5a34', 1.4) +
  [[-8, -18], [0, -21], [8, -17], [-3, -13], [5, -12]].map(([x = 0, y = 0]) => oval(x, y, 5.4, 4.4, '#6f8242')).join('') +
  [[-6, -10], [4, -8]].map(([x = 0, y = 0]) => shape(`M${x - 3} ${y - 3}H${x + 3}L${x} ${y + 4}Z`, '#5a2a48')).join('')

const wheat = [-7, -3, 1, 5, 9].map((x) => line(`M${x} 0Q${x - 1} -10 ${x + 1} -19`, '#c69a3e', 1.7) + oval(x + 1, -20, 1.7, 4, '#e2bf62')).join('')

const cane = [-7, -2, 3, 8].map((x) => line(`M${x} 0L${x + 1} -32`, '#a5a452', 2.4) + line(`M${x + 1} -30Q${x + 7} -40 ${x + 12} -31M${x + 1} -30Q${x - 6} -40 ${x - 9} -30M${x} -18Q${x + 7} -25 ${x + 10} -17`, '#6f8a3e', 1.8)).join('')

const tobacco = [-60, -25, 15, 50, -90, 85].map((a) => `<g transform="translate(0 -6) rotate(${a})">${lit('M0 0C7 -6 6 -16 0 -23C-6 -16 -7 -6 0 0Z', '#7f9a4a')}</g>`).join('') + oval(0, -28, 3, 3, '#d8a0a0')

const pepper = line('M0 0V-30', '#6a4a2a', 2.6) + [[0, -28, 5], [-4, -22, 6], [4, -18, 6], [-3, -12, 6.5], [4, -7, 6]].map(([x = 0, y = 0, r = 5]) => oval(x, y, r, r * 0.8, '#4f7038')).join('') + line('M-6 -18V-11M6 -14V-7M0 -23V-17', '#8f3a26', 2.2)

const sheep = (x: number, y: number, s: number, side = 1): string =>
  `<g transform="translate(${x} ${y}) scale(${s * side} ${s})">${oval(0, 0, 14, 3, 'url(#yd-shadow)')}${line('M-7 0V-6M-3 0V-6M5 0V-6M9 0V-6', '#3a2a20', 2)}${oval(0, -11, 13, 8.5, '#d9cfb8')}${oval(-2, -13, 10, 6, '#f1ead8')}${oval(13, -14, 5, 4.4, '#4a382a')}${line('M10 -17L7 -15', '#4a382a', 2.4)}</g>`

const boat = (x: number, y: number, s: number): string =>
  at(x, y, line('M0 -6V-40', DARK_WOOD, 2.4) + lit('M2 -38Q24 -28 20 -10L2 -9Z', '#e6dabc') + lit('M-26 -8H28L20 4H-18Z', WOOD, 'down') + line('M-26 -8H28', PALE_WOOD, 1.8) + line('M-22 7H26', '#dfe8e4', 1.4, 'opacity=".6"'), s)

const water = (color = '#7f9ea4'): string =>
  shape('M0 180V104C70 92 130 106 190 98S270 100 300 94V180Z', color) +
  shape('M0 180V104C70 92 130 106 190 98S270 100 300 94V180Z', 'url(#yd-down)') +
  line('M20 120H70M110 130H170M210 118H270M40 146H110M160 154H240', '#eef3ea', 1.4, 'opacity=".45"')

const saltHeap = (x: number, y: number, s: number): string =>
  at(x, y, oval(0, 1, 18, 3, 'url(#yd-shadow)') + lit('M-16 0Q-4 -8 0 -22Q4 -8 16 0Z', '#f5f1e6'), s)

const tusk = (x: number, y: number, side: 1 | -1): string =>
  `<g transform="translate(${x} ${y}) scale(${side} 1)">${lit('M0 0C-2 -20 6 -36 22 -42C14 -30 10 -16 9 0Z', '#efe3c6')}</g>`

const palm = (x: number, y: number, s = 1): string =>
  at(
    x,
    y,
    line('M0 0Q6 -30 2 -58', '#7a5a38', 5) +
      [-80, -45, -12, 20, 52, 84].map((a) => `<g transform="translate(2 -58) rotate(${a})">${shape('M0 0C6 -10 6 -24 0 -36C-5 -24 -5 -10 0 0Z', '#5f7f42')}</g>`).join(''),
    s,
  )

const LANDS: Record<ManorGood, () => string> = {
  wine: () => slope('#a3a062') + farmhouse(214, 80, 0.9) + rows('#8a6a44', vine, 30),
  cloth: () =>
    slope('#8c9a5c') +
    farmhouse(70, 88, 0.95, '#8a7a4c', '#d8cba8') +
    line('M0 116H300M0 110H300', '#7a5c38', 2.2) +
    line(Array.from({ length: 16 }, (_, i) => `M${i * 20 + 4} 104V121`).join(''), '#6a4c2c', 3) +
    sheep(184, 98, 0.62) +
    sheep(222, 92, 0.58, -1) +
    sheep(150, 90, 0.5) +
    sheep(60, 146, 1) +
    sheep(118, 162, 1.15, -1) +
    sheep(186, 142, 0.95) +
    sheep(244, 164, 1.15, -1),
  grain: () => slope('#b9a558') + farmhouse(84, 82, 0.95, '#9a7a44') + rows('#a88a48', wheat, 17),
  sugar: () => slope('#93a055') + farmhouse(222, 82, 0.95) + rows('#8a6a44', cane, 24),
  spices: () => slope('#7f9458') + hut(86, 84, 0.95) + palm(250, 88, 0.8) + rows('#7a5a3c', pepper, 26),
  fineSpices: () => slope('#7c9358') + hut(214, 84, 0.95) + palm(28, 96, 0.8) + rows('#7a5a3c', tree('#4f7a40', '#c4623a'), 34),
  fish: () =>
    slope('#98a072') +
    farmhouse(58, 90, 0.95, '#7a5236', '#a8855a') +
    water() +
    boat(216, 118, 0.7) +
    boat(110, 136, 0.95) +
    line('M196 176L206 140L216 176M276 176L286 140L296 176M206 142H286', DARK_WOOD, 3.4) +
    line('M206 144Q246 172 286 144M206 144Q226 182 246 158Q266 182 286 144M216 150V166M232 156V174M260 156V174M276 150V166', '#cdbf98', 1.1),
  salt: () =>
    slope('#b5a884') +
    farmhouse(236, 82, 0.85, '#a5573a') +
    shape('M8 96H292L300 180H0Z', '#cfc4a8') +
    [
      [100, 12, 0.6],
      [122, 16, 0.8],
      [148, 26, 1],
    ]
      .map(([y = 0, h = 0], row) => [0, 1, 2, 3].map((i) => shape(`M${12 - row * 4 + i * (70 + row * 2)} ${y}h${62 + row * 2}l${(i - 1.5) * 3} ${h}h-${62 + row * 2}Z`, i % 2 ? '#a9c0c0' : '#bccfcb') + line(`M${20 + i * 72} ${y + 4}h24`, '#fff', 1.2, 'opacity=".6"')).join(''))
      .join('') +
    saltHeap(80, 120, 0.7) +
    saltHeap(152, 121, 0.7) +
    saltHeap(224, 120, 0.7) +
    saltHeap(76, 147, 0.95) +
    saltHeap(150, 176, 1.25) +
    saltHeap(228, 148, 0.95),
  furs: () =>
    slope('#80906a') +
    [22, 48, 250, 278].map((x, i) => at(x, 92 - (i % 2) * 8, line('M0 0V-12', '#4a3420', 3) + shape('M0 -64L-16 -30H-8L-20 -10H20L8 -30H16Z', '#4a6248') + shape('M0 -64L16 -30H8L20 -10H4Z', '#1a0e06', 'opacity=".2"'), 0.9)).join('') +
    farmhouse(142, 96, 1.05, '#6a4c30', '#9a7448') +
    [54, 128, 204, 262]
      .map((x, i) => line(`M${x - 20} 172L${x - 16} 122M${x + 20} 172L${x + 16} 122M${x - 20} 126H${x + 20}`, DARK_WOOD, 3.2) + lit(`M${x - 12} 128Q${x} 134 ${x + 12} 128L${x + 9} 142L${x + 14} 154L${x + 4} 152L${x} 166L${x - 4} 152L${x - 14} 154L${x - 9} 142Z`, ['#8a5a34', '#5a4334', '#a88a6a', '#6e4630'][i] ?? WOOD))
      .join(''),
  ivory: () =>
    slope('#a59c62') +
    palm(34, 90, 0.95) +
    palm(270, 92, 0.85) +
    farmhouse(150, 100, 1.35, '#a5573a', '#efe6cf') +
    line(Array.from({ length: 26 }, (_, i) => `M${i * 12 + 3} 116V136`).join(''), '#8a6a40', 6) +
    [60, 78, 96].map((x) => tusk(x, 172, 1)).join('') +
    [236, 218, 200].map((x) => tusk(x, 172, -1)).join('') +
    crate(128, 174, 44, 26),
  tobacco: () => slope('#8f9a58') + hut(74, 86, 1.05) + palm(262, 90, 0.85) + rows('#7a5236', tobacco, 28),
  cocoa: () => slope('#7c9054') + hut(222, 86, 1) + palm(30, 94, 0.9) + rows('#6f4d32', tree('#587a3c', '#b8622e'), 36),
  coffee: () => slope('#a09a62') + farmhouse(78, 84, 0.95, '#b99a68', '#e2cfa2') + rows('#8a6644', bush('#4f7440', '#a8382a'), 27),
  indigo: () => slope('#96a060') + farmhouse(218, 84, 0.95, '#b99a68', '#e2cfa2') + rows('#7a5a3c', bush('#5f7f6a', '#5a5f9a'), 25),
  silk: () =>
    slope('#86965c') +
    farmhouse(150, 98, 1.3, '#4f5a58', '#e8dcc0') +
    [30, 66, 236, 272].map((x) => at(x, 104, tree('#6a8a48'), 1.1)).join('') +
    [40, 104, 168, 232]
      .map((x, i) => line(`M${x - 22} 174V126M${x + 22} 174V126M${x - 24} 128H${x + 24}`, DARK_WOOD, 3) + [-13, 0, 13].map((dx) => lit(`M${x + dx - 4} 129Q${x + dx - 7} 150 ${x + dx} 158Q${x + dx + 7} 150 ${x + dx + 4} 129Z`, i % 2 ? '#c9a24a' : '#f0e2b8', 'round')).join(''))
      .join(''),
  silver: () =>
    slope('#8f9270') +
    shape('M60 132C70 70 110 26 150 26S236 72 244 132Z', '#8a8272') +
    shape('M150 26C190 26 236 72 244 132H170Z', '#1a0e06', 'opacity=".2"') +
    line('M92 100L110 72L128 84M176 60L196 78L206 104', '#6a6254', 2, 'opacity=".6"') +
    shape('M122 134V100Q150 74 178 100V134Z', '#1c120a') +
    line('M122 136V98H178V136M118 98H182', WOOD, 6) +
    line('M138 136L112 180M162 136L188 180M133 146H167M127 158H173M121 170H179', '#6a5640', 3) +
    at(150, 162, lit('M-20 -22H20L16 -2H-16Z', '#5a4632') + oval(0, -23, 17, 5, '#b9bcb8') + oval(-5, -25, 5, 3, '#e6e8e4') + oval(7, -25, 4, 2.6, '#d8dad6') + oval(-10, 0, 5, 5, '#3e3a38') + oval(10, 0, 5, 5, '#3e3a38')) +
    at(60, 172, lit('M-26 0Q-14 -20 0 -24Q16 -18 26 0Z', '#a9a79c') + oval(-6, -10, 4, 2.6, '#e6e8e4') + oval(8, -8, 3, 2, '#e6e8e4')) +
    farmhouse(256, 126, 0.75, '#4f5a58'),
  porcelain: () =>
    slope('#8c985c') +
    palm(24, 96, 0.9) +
    palm(280, 96, 0.85) +
    farmhouse(150, 112, 1.6, '#4f5a58', '#e8dcc0') +
    plank([40, 142, 220, 8], WOOD, 'down') +
    box([50, 150, 7, 26], DARK_WOOD) +
    box([243, 150, 7, 26], DARK_WOOD) +
    [64, 98, 132, 166, 200, 234]
      .map((x, i) =>
        i % 2
          ? lit(`M${x - 13} 131H${x + 13}Q${x + 9} 142 ${x + 5} 142H${x - 5}Q${x - 9} 142 ${x - 13} 131Z`, '#f1efe6', 'round') + line(`M${x - 11} 134H${x + 11}`, '#3f5a8c', 2)
          : lit(`M${x - 6} 142C${x - 14} 132 ${x - 12} 118 ${x - 4} 114V108H${x + 4}V114C${x + 12} 118 ${x + 14} 132 ${x + 6} 142Z`, '#f1efe6', 'round') + line(`M${x - 9} 124Q${x} 130 ${x + 9} 124M${x - 9} 132Q${x} 126 ${x + 9} 132`, '#3f5a8c', 1.8),
      )
      .join('') +
    crate(84, 178, 40, 22) +
    crate(178, 178, 40, 22),
}

const SKY = box([0, 0, LAND_WIDTH, LAND_HEIGHT], 'url(#yd-sky)') + shape('M0 92Q60 52 130 70T300 60V120H0Z', '#a9b89c', 'opacity=".7"')

/** What the player's own land shows beside the crop: the harvest packed for the warehouse. */
const harvest = sack(262, 178, 0.95) + sack(284, 180, 0.85, '#bda274')

export const landArt = (good: ManorGood, isOwned: boolean): string => LANDS[good]() + (isOwned ? harvest : '')

/** The same land as a picture of its own, with the sky over it. */
export const landPicture = (good: ManorGood, isOwned: boolean): string => SKY + landArt(good, isOwned)


