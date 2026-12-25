import type { WorkshopId } from '../../../data/workshops.ts'
import { darker, lighter, line, oval, shape } from '../../people/figure.ts'
import type { Origin } from '../../people/origins.ts'
import {
  at,
  barrel,
  bolt,
  box,
  BRASS,
  cask,
  cauldron,
  CLAY,
  COPPER,
  crate,
  DARK_WOOD,
  drape,
  drip,
  FLOOR,
  fire,
  hearth,
  IRON,
  jar,
  lantern,
  LINEN,
  lit,
  logs,
  PALE_WOOD,
  plank,
  post,
  room,
  sack,
  shadow,
  shelf,
  steam,
  STONE,
  table,
  tub,
  windowLight,
  WOOD,
} from './things.ts'
import { worker } from './worker.ts'

/** What goes on inside a workshop, with the people of its country at work. */
type Craft = (origin: Origin) => string

const GRAIN = '#d9b45c'
const INDIGO = '#2c3d63'
const MADDER = '#8f3a2a'
const SPIRIT = '#d99a4a'

const pole = (length: number, color = PALE_WOOD): string =>
  line(`M-4 -${length * 0.35}L6 ${length * 0.65}`, darker(color, 0.4), 4.4) +
  line(`M-4.6 -${length * 0.35}L5.4 ${length * 0.65}`, color, 2.6)

const distillery: Craft = (origin) =>
  room({ wall: 'brick', color: '#a97f62', floor: '#80684a' }) +
  windowLight(26, 48) +
  hearth(94, 184, 92, 58) +
  // copper pot, its head and the swan neck running into the worm tub
  lit('M100 126C96 94 118 84 140 84C162 84 184 94 180 126Z', COPPER, 'round') +
  line('M99 122H181', darker(COPPER, 0.5), 3) +
  lit('M124 86C122 66 130 56 140 56C150 56 158 66 156 86Z', COPPER, 'round') +
  line('M144 58C168 30 210 36 226 70L230 104', darker(COPPER, 0.45), 13) +
  line('M144 58C168 30 210 36 226 70L230 104', COPPER, 9.5) +
  line('M146 54C170 30 206 36 222 66', lighter(COPPER, 0.5), 2.2) +
  tub(236, 188, 74, 84, '#7f98a0') +
  line('M262 172H286V178', COPPER, 5) +
  drip(286, 182, SPIRIT) +
  jar(288, 206, 0.75, STONE) +
  barrel(332, 178, 34, 48) +
  barrel(316, 204, 34, 46) +
  sack(28, 194, 1.05, '#c9b083', GRAIN) +
  sack(56, 202, 0.95, '#bda274') +
  steam(140, 48, 0.9) +
  at(82, 204, worker(origin, 0, { near: [20, -48], far: [24, -56], apron: '#6b4a30', tool: line('M-6 -10L22 16', IRON, 3.4) }), 0.98)

const sugarMill: Craft = (origin) =>
  room({ wall: 'plaster', color: '#d3bd92', floor: '#94795a' }) +
  windowLight(296, 44) +
  // three upright rollers in their frame, cane between them, juice below
  shadow(150, 186, 84) +
  plank([84, 58, 132, 13], DARK_WOOD, 'down') +
  plank([84, 164, 132, 16], DARK_WOOD, 'down') +
  post(90, 58, 184, 12) +
  post(210, 58, 184, 12) +
  [118, 150, 182]
    .map(
      (x) =>
        plank([x - 14, 72, 28, 92], x === 150 ? WOOD : PALE_WOOD, 'round') +
        box([x - 14, 76, 28, 5], IRON) +
        box([x - 14, 154, 28, 5], IRON) +
        `<g>${line([-9, -3, 3, 9].map((dx) => `M${x + dx} 84V151`).join(''), '#1a0e06', 1.2, 'opacity=".35"')}</g>`,
    )
    .join('') +
  line('M56 112L166 122M54 118L164 127M58 106L160 117', '#8f9a4c', 4) +
  line('M56 111L166 121', '#c4c67a', 1.3) +
  shape('M112 180H190L184 190H118Z', '#c9a35a') +
  tub(152, 210, 66, 20, '#b98a3e') +
  drip(150, 190, '#d9b45c') +
  // the still that turns molasses into rum
  hearth(232, 182, 58, 40) +
  lit('M236 142C234 118 246 110 261 110C276 110 288 118 286 142Z', COPPER, 'round') +
  line('M262 112C264 88 300 88 312 122', darker(COPPER, 0.4), 9) +
  line('M262 112C264 88 300 88 312 122', COPPER, 6) +
  barrel(322, 190, 38, 60) +
  line('M16 200L64 184M12 194L62 180M18 206L66 190M20 211L60 196', '#7f8a3e', 4.6) +
  line('M16 199L64 183M18 205L66 189', '#b5b96a', 1.4) +
  steam(258, 100, 0.8) +
  at(46, 200, worker(origin, 1, { near: [24, -76], far: [28, -84], apron: LINEN }), 0.98)

const potashWorks: Craft = (origin) =>
  room({ wall: 'planks', color: '#8a6a48', floor: '#75654e' }) +
  windowLight(24, 42) +
  logs(54, 206, 1.05) +
  logs(48, 176, 0.7) +
  hearth(112, 192, 128, 58, STONE) +
  cauldron(176, 116, 146, 32, IRON, '#e4dfd0') +
  steam(150, 98, 1.2) +
  steam(204, 92, 1) +
  tub(326, 184, 48, 52, '#8f8a7c') +
  barrel(286, 208, 36, 44) +
  oval(286, 163, 12, 4, '#efeadd') +
  shelf(258, 88, 84) +
  jar(276, 88, 0.72) +
  jar(300, 88, 0.72, STONE) +
  jar(324, 88, 0.72) +
  at(258, 196, worker(origin, 0, { near: [22, -70], far: [28, -62], isMirrored: true, apron: '#6b5238', tool: line('M-14 26L34 -12', PALE_WOOD, 3.6) + shape('M30 -14L44 -20L40 -8Z', WOOD) }), 1)

const brewery: Craft = (origin) =>
  room({ wall: 'brick', color: '#a4745a', floor: '#7d674c' }) +
  windowLight(300, 40, 38, 46) +
  hearth(24, 190, 104, 62) +
  lit('M26 130C20 88 44 72 76 72C108 72 132 88 126 130Z', COPPER, 'round') +
  line('M25 122H127', darker(COPPER, 0.5), 3) +
  lit('M60 74V46H92V74Z', COPPER, 'round') +
  oval(76, 46, 16, 4, darker(COPPER, 0.4)) +
  steam(76, 38, 1.1) +
  line('M122 112H158V126', COPPER, 6) +
  // the open tun with foam over its brim
  tub(188, 194, 88, 68, '#c98f3c') +
  shape('M146 126C140 116 154 112 162 116C168 106 184 108 188 114C196 106 212 108 214 116C226 112 238 118 230 128C204 138 168 138 146 126Z', '#f6ecd2') +
  line('M158 122C164 118 170 118 174 122M192 121C198 116 206 117 210 122', '#cdbb92', 1.4) +
  cask(286, 186, 21) +
  cask(330, 186, 21) +
  cask(308, 150, 21) +
  sack(146, 210, 0.85, '#c9b083', GRAIN) +
  shelf(150, 66, 96) +
  [164, 184, 204, 226].map((x) => lit(`M${x - 6} 66V50H${x + 6}V66Z`, STONE, 'round') + line(`M${x + 6} 54Q${x + 12} 58 ${x + 6} 62`, STONE, 2)).join('') +
  at(246, 204, worker(origin, 1, { near: [28, -82], far: [22, -72], isMirrored: true, apron: LINEN, tool: line('M-14 -22L8 34', PALE_WOOD, 3.6) }), 1)

const fishRacks: Craft = (origin) => {
  const cod = (x: number, y: number) =>
    lit(`M${x - 3} ${y}H${x + 3}L${x + 2} ${y + 5}C${x + 10} ${y + 14} ${x + 8} ${y + 30} ${x} ${y + 44}C${x - 8} ${y + 30} ${x - 10} ${y + 14} ${x - 2} ${y + 5}Z`, '#dcc79a') +
    line(`M${x} ${y + 8}V${y + 38}M${x - 4} ${y + 18}L${x} ${y + 22}L${x + 4} ${y + 18}M${x - 4} ${y + 26}L${x} ${y + 30}L${x + 4} ${y + 26}`, '#8a744c', 0.9, 'opacity=".7"')
  const row = (y: number, xs: readonly number[]) =>
    line(`M22 ${y}H338`, DARK_WOOD, 6) + line(`M22 ${y - 1.4}H338`, PALE_WOOD, 1.6) + `<g>${xs.map((x) => cod(x, y)).join('')}</g>`
  return (
    // an open shore: sky, fjord and rocks instead of walls
    box([0, 0, 360, 160], 'url(#yd-sky)') +
    shape('M0 112L48 58L84 92L130 42L186 100L236 62L292 104L360 70V150H0Z', '#8c9a94') +
    shape('M130 42L148 62L136 66L126 60L116 66ZM48 58L58 72L46 76L36 71Z', '#eef0ea') +
    box([0, 122, 360, 40], '#6f8c94') +
    line('M20 134H92M130 142H210M240 132H330M60 150H130', '#dfe8e4', 1.2, 'opacity=".5"') +
    shape('M0 154C60 144 120 158 190 150S320 156 360 148V220H0Z', '#8f8a76') +
    shape('M0 172C70 164 150 178 220 170S330 176 360 168V220H0Z', '#a39c84') +
    line('M36 206L62 24L88 206M170 206L190 24L212 206M292 206L314 24L338 206', DARK_WOOD, 7) +
    line('M35 206L61 24M169 206L189 24M291 206L313 24', PALE_WOOD, 2) +
    row(38, [82, 104, 126, 148, 168, 214, 236, 258, 280]) +
    row(98, [84, 106, 128, 150, 224, 246, 268]) +
    tub(300, 212, 52, 26, '#c9cfc6') +
    line('M282 184L300 176M296 186L318 178', '#8fa0a4', 5) +
    at(212, 212, worker(origin, 0, { near: [22, -96], far: [28, -90], isMirrored: true, apron: '#7a6a4a' }), 1) +
    crate(20, 214, 46, 26)
  )
}

const bakery: Craft = (origin) => {
  const biscuit = (x: number, y: number) => oval(x, y + 1.6, 8, 4, '#8a5a2c') + oval(x, y, 8, 3.8, '#e3bd7e') + line(`M${x - 3} ${y}H${x - 2}M${x + 2} ${y}H${x + 3}`, '#a8743a', 1.2)
  return (
    room({ wall: 'plaster', color: '#dcc79e', floor: '#97805e' }) +
    // the great domed oven
    lit('M14 190V108C14 58 56 44 92 44C128 44 170 58 170 108V190Z', '#b98567', 'side') +
    shape('M14 190V108C14 58 56 44 92 44C128 44 170 58 170 108V190Z', 'url(#yd-bricks)') +
    lit('M74 46V13H112V46Z', '#a87456', 'side') +
    shape('M50 150V118C50 92 134 92 134 118V150Z', '#22130a') +
    line('M50 150V118C50 92 134 92 134 118V150', '#6b4634', 5) +
    fire(78, 149, 34, 28) +
    fire(110, 149, 24, 20) +
    plank([40, 150, 104, 9], STONE, 'down') +
    steam(92, 32, 0.8) +
    windowLight(286, 38, 42, 48) +
    table(214, 200, 130, 48) +
    [232, 254, 276].map((x) => biscuit(x, 149)).join('') +
    [243, 265].map((x) => biscuit(x, 143)).join('') +
    lit('M296 152C294 140 306 134 316 136C328 134 334 144 330 152Z', '#efe2c0', 'down') +
    shelf(196, 88, 74) +
    [210, 232, 254].map((x) => lit(`M${x - 10} 88C${x - 12} 74 ${x + 12} 74 ${x + 10} 88Z`, '#c98f4c', 'round')).join('') +
    sack(332, 214, 0.95, '#d9c79c', '#f3ead0') +
    at(196, 206, worker(origin, 1, { near: [30, -62], far: [36, -60], isMirrored: true, apron: LINEN, tool: line('M-22 4L44 -2', PALE_WOOD, 3.6) + lit('M42 -5H66Q70 -2 66 2H42Z', PALE_WOOD, 'down') + biscuit(56, -6) }), 1)
  )
}

const bodega: Craft = (origin) =>
  box([0, 0, 360, 160], '#6d523c') +
  box([0, 0, 360, 160], 'url(#yd-stones)') +
  box([0, FLOOR, 360, 60], '#8a7354') +
  box([0, FLOOR, 360, 16], 'url(#yd-lid)', 'opacity=".5"') +
  // whitewashed arches running away
  [0, 120, 240].map((x) => `<path d="M${x} 0H${x + 120}V160H${x + 108}V72Q${x + 108} 26 ${x + 60} 26Q${x + 12} 26 ${x + 12} 72V160H${x}Z" fill="#dccba2"/><path d="M${x + 12} 160V72Q${x + 12} 26 ${x + 60} 26Q${x + 108} 26 ${x + 108} 72" fill="none" stroke="#8a744c" stroke-width="3"/>`).join('') +
  box([0, 0, 360, 160], 'url(#yd-side)') +
  // the solera: youngest wine on top, oldest below
  [44, 92, 140].map((x) => cask(x, 180, 24)).join('') +
  [68, 116].map((x) => cask(x, 139, 24)).join('') +
  cask(92, 98, 24) +
  [256, 304, 346].map((x) => cask(x, 180, 24)).join('') +
  [280, 326].map((x) => cask(x, 139, 24)).join('') +
  plank([14, 203, 158, 7], DARK_WOOD, 'down') +
  plank([228, 203, 132, 7], DARK_WOOD, 'down') +
  lantern(180, 44) +
  line('M140 192H152V196', BRASS, 4) +
  drip(152, 199, '#c98a3a') +
  jar(154, 217, 0.5, STONE) +
  at(202, 210, worker(origin, 0, { near: [22, -72], far: [18, -56], apron: '#6b3a2a', tool: line('M0 4V-24', IRON, 2) + lit('M-5 -24H5L4 -36H-4Z', '#dcb060', 'round') }), 1)

const sugarRefinery: Craft = (origin) => {
  const mould = (x: number, y: number) =>
    lit(`M${x - 11} ${y}H${x + 11}L${x + 3} ${y + 34}H${x - 3}Z`, CLAY, 'round') + oval(x, y, 11, 3, '#f4ecd8') + drip(x, y + 38, '#8a5a2e') + lit(`M${x - 8} ${y + 40}H${x + 8}L${x + 10} ${y + 58}H${x - 10}Z`, STONE, 'round')
  const loaf = (x: number, y: number) => lit(`M${x - 11} ${y}C${x - 10} ${y - 22} ${x - 5} ${y - 38} ${x} ${y - 38}C${x + 5} ${y - 38} ${x + 10} ${y - 22} ${x + 11} ${y}Z`, '#f6f0e0') + box([x - 11, y - 9, 22, 7], '#4a5f86', 'opacity=".75"')
  return (
    room({ wall: 'brick', color: '#a8806a', floor: '#86705a' }) +
    windowLight(292, 40, 44, 52) +
    hearth(20, 192, 116, 56) +
    cauldron(78, 118, 128, 32, COPPER, '#e9cf96') +
    steam(54, 100, 1.1) +
    steam(102, 96, 0.9) +
    shelf(166, 84, 108) +
    [180, 206, 232, 258].map((x) => loaf(x, 84)).join('') +
    plank([196, 136, 156, 7], WOOD, 'down') +
    box([204, 143, 7, 60], DARK_WOOD) +
    box([336, 143, 7, 60], DARK_WOOD) +
    [228, 256, 284, 312].map((x) => mould(x, 134)).join('') +
    sack(24, 214, 0.85, '#c9b083', '#c79a5c') +
    at(162, 206, worker(origin, 0, { near: [24, -78], far: [30, -70], isMirrored: true, apron: LINEN, tool: line('M-12 -14L22 22', PALE_WOOD, 3.2) + shape('M18 18Q34 18 30 32Q18 32 18 18Z', COPPER) }), 1)
  )
}

const dyeWorks: Craft = (origin) =>
  room({ wall: 'planks', color: '#a58a66', floor: '#7f7260' }) +
  windowLight(18, 44, 38, 46) +
  plank([84, 30, 268, 7], DARK_WOOD, 'down') +
  `<g>${drape(92, 36, 46, 78, '#ece2c8')}${drape(144, 36, 46, 88, '#8ea0b8')}${drape(196, 36, 46, 82, '#4c6594')}${drape(248, 36, 46, 90, INDIGO)}${drape(300, 36, 44, 74, MADDER)}</g>` +
  tub(136, 206, 98, 56, INDIGO) +
  line('M112 149Q130 145 150 149', '#7f97c4', 1.8, 'opacity=".8"') +
  tub(262, 200, 80, 48, '#a34a34') +
  drip(270, 130, INDIGO) +
  bolt(312, 206, 34, 9, INDIGO) +
  bolt(306, 190, 34, 9, '#ece2c8') +
  sack(26, 208, 0.8, '#c9b083', '#33456d') +
  at(70, 206, worker(origin, 0, { near: [32, -72], far: [38, -80], apron: '#45567a', tool: pole(66) }), 1) +
  steam(136, 138, 0.7)

/** An upright loom: warp above, the finished web growing below. */
const loom = (x: number, w: number, web: string): string =>
  shadow(x + w / 2, 202, w * 0.56) +
  box([x + 8, 42, w - 16, 60], '#efe3c4') +
  line(Array.from({ length: Math.floor((w - 20) / 5) }, (_, i) => `M${x + 11 + i * 5} 42V102`).join(''), '#8a744c', 0.9, 'opacity=".7"') +
  web +
  plank([x - 6, 32, w + 12, 13], WOOD, 'down') +
  plank([x - 6, 180, w + 12, 13], WOOD, 'down') +
  post(x, 24, 202, 12, DARK_WOOD) +
  post(x + w, 24, 202, 12, DARK_WOOD)

const spools = (x: number, y: number, colors: readonly string[]): string =>
  colors.map((c, i) => line(`M${x + i * 15} ${y - 22}V${y}`, '#5a4a34', 1) + lit(`M${x + i * 15 - 4} ${y}H${x + i * 15 + 4}V${y + 13}H${x + i * 15 - 4}Z`, c, 'round')).join('')

const yarnBasket = (x: number, y: number): string =>
  [
    [-10, -20, MADDER],
    [6, -22, INDIGO],
    [15, -18, BRASS],
    [-1, -27, '#6d7a45'],
  ]
    .map(([dx, dy, c]) => oval(x + Number(dx), y + Number(dy), 8.5, 8, String(c)) + line(`M${x + Number(dx) - 6} ${y + Number(dy) - 2}Q${x + Number(dx)} ${y + Number(dy) + 4} ${x + Number(dx) + 6} ${y + Number(dy)}`, '#1a0e06', 0.9, 'opacity=".4"'))
    .join('') +
  shadow(x, y, 24) +
  lit(`M${x - 24} ${y - 18}H${x + 24}L${x + 18} ${y}H${x - 18}Z`, '#a87f4c', 'round') +
  line(`M${x - 23} ${y - 13}H${x + 23}M${x - 21} ${y - 7}H${x + 21}`, '#5a3c20', 1.2, 'opacity=".6"')

const tapestryWorks: Craft = (origin) =>
  room({ wall: 'plaster', color: '#cfb88c', floor: '#8a6e4e' }) +
  windowLight(300, 38, 42, 56) +
  loom(
    86,
    168,
    box([94, 100, 152, 82], '#7a3326') +
      box([102, 107, 136, 75], '#d6c08a') +
      shape('M102 182V150C130 138 152 152 176 144S222 138 238 146V182Z', '#66763f') +
      shape('M102 182V164C140 156 190 170 238 160V182Z', '#4c5c34') +
      line('M128 152V128M210 148V122', '#5a3a1c', 4) +
      oval(128, 124, 13, 12, '#4f6236') +
      oval(210, 118, 14, 12, '#5d7040') +
      // a white stag between the trees
      shape('M154 156L156 140L150 134L146 126L152 128L156 132L176 134L182 130L184 142L180 156H177L176 146H160L158 156Z', '#efe5cc') +
      line('M149 127L144 118M150 126L152 116', '#efe5cc', 1.6) +
      line('M96 104H244', '#d0a048', 1.6, 'stroke-dasharray="4 3"'),
  ) +
  spools(118, 84, [MADDER, BRASS, INDIGO, '#6d7a45', '#e9dec4', MADDER, INDIGO]) +
  yarnBasket(286, 212) +
  drape(14, 34, 50, 96, MADDER) +
  line('M8 33H70', DARK_WOOD, 4) +
  at(76, 210, worker(origin, 1, { near: [36, -84], far: [44, -72], apron: '#5a6a72' }), 1)

const soapWorks: Craft = (origin) => {
  const bars = (x: number, y: number) =>
    [0, 1, 2, 3].map((i) => plank([x + i * 17, y - 11, 14, 11], i % 2 ? '#cfc98c' : '#dcd6a2', 'down')).join('')
  return (
    room({ wall: 'stone', color: '#d2be96', floor: '#94805f' }) +
    windowLight(20, 40, 38, 48) +
    hearth(76, 194, 128, 56, STONE) +
    cauldron(140, 118, 146, 34, '#6b4a34', '#c3bd78') +
    steam(116, 100, 1.1) +
    steam(166, 96, 0.9) +
    post(246, 58, 206, 7) +
    post(344, 58, 206, 7) +
    [84, 118, 152, 186].map((y) => plank([242, y, 106, 5], WOOD, 'down') + bars(262, y)).join('') +
    jar(32, 208, 1.1, CLAY) +
    jar(58, 214, 0.9, CLAY) +
    oval(32, 173, 5, 1.6, '#8a8a3a') +
    at(224, 200, worker(origin, 0, { near: [28, -84], far: [34, -76], isMirrored: true, apron: LINEN, tool: line('M-16 -20L20 34', PALE_WOOD, 3.8) }), 1)
  )
}

const goblet = (x: number, y: number, tint: string): string =>
  shape(`M${x - 7} ${y - 24}H${x + 7}C${x + 7} ${y - 13} ${x + 3} ${y - 11} ${x} ${y - 11}C${x - 3} ${y - 11} ${x - 7} ${y - 13} ${x - 7} ${y - 24}Z`, tint, 'opacity=".85"') +
  line(`M${x} ${y - 11}V${y - 1}M${x - 5} ${y - 0.5}H${x + 5}`, tint, 2) +
  line(`M${x - 4.5} ${y - 22}V${y - 16}`, '#fff', 1.2, 'opacity=".8"')

const glassWorks: Craft = (origin) =>
  room({ wall: 'brick', color: '#9c6d57', floor: '#76614c' }) +
  oval(104, 132, 150, 110, 'url(#yd-glow)', 'opacity=".55"') +
  lit('M20 196V112C20 62 64 46 104 46C144 46 188 62 188 112V196Z', '#a8705a', 'side') +
  shape('M20 196V112C20 62 64 46 104 46C144 46 188 62 188 112V196Z', 'url(#yd-bricks)') +
  lit('M84 48V13H124V48Z', '#95614c', 'side') +
  [
    [66, 116],
    [142, 116],
  ].map(([x = 0, y = 0]) => shape(`M${x - 22} ${y + 22}V${y}Q${x} ${y - 24} ${x + 22} ${y}V${y + 22}Z`, '#ffb347') + shape(`M${x - 14} ${y + 22}V${y + 6}Q${x} ${y - 12} ${x + 14} ${y + 6}V${y + 22}Z`, '#ffe9a8') + line(`M${x - 22} ${y + 22}V${y}Q${x} ${y - 24} ${x + 22} ${y}V${y + 22}`, '#5a3426', 4.4)).join('') +
  plank([26, 138, 156, 8], STONE, 'down') +
  shape('M84 196V170Q104 152 124 170V196Z', '#22130a') +
  fire(104, 195, 30, 26) +
  shelf(222, 78, 128) +
  shelf(222, 118, 128) +
  [234, 256, 278, 300, 322, 342].map((x, i) => goblet(x, 78, i % 3 === 0 ? '#7fa6a4' : '#dfeae4')).join('') +
  [236, 262, 290, 318, 340].map((x, i) => goblet(x, 118, i % 2 ? '#c98a5a' : '#cfe0dc')).join('') +
  table(286, 208, 66, 40) +
  goblet(304, 168, '#dfeae4') +
  goblet(326, 168, '#8fb0c0') +
  tub(258, 214, 40, 24, '#8aa2a8') +
  at(224, 206, worker(origin, 0, { near: [22, -74], far: [34, -68], isMirrored: true, apron: '#5a3a28', tool: line('M-12 -7L38 20', IRON, 3) + `<g class="yard-blow">${oval(48, 26, 14, 13, '#ff9d45', 'opacity=".9"')}${oval(45, 22, 6, 5, '#fff0c0', 'opacity=".9"')}</g>` }), 1)

const carpetWorks: Craft = (origin) => {
  const star = (x: number, y: number, r: number, c: string) => shape(`M${x} ${y - r}L${x + r * 0.8} ${y}L${x} ${y + r}L${x - r * 0.8} ${y}Z`, c)
  return (
    room({ wall: 'plaster', color: '#d8c096', floor: '#94785a' }) +
    windowLight(306, 40, 38, 54) +
    loom(
      72,
      192,
      box([80, 98, 176, 84], '#8a3426') +
        box([88, 106, 160, 76], '#26385a') +
        line('M84 102H252', '#e0bf72', 3, 'stroke-dasharray="3 4"') +
        [112, 168, 224].map((x) => star(x, 146, 30, '#c99a3e') + star(x, 146, 21, '#8a3426') + star(x, 146, 10, '#efe3c4')).join('') +
        [140, 196].map((x) => star(x, 122, 9, '#efe3c4') + star(x, 170, 9, '#efe3c4')).join(''),
    ) +
    spools(104, 80, [MADDER, INDIGO, BRASS, LINEN, '#6d7a45', MADDER, INDIGO, BRASS]) +
    yarnBasket(294, 212) +
    bolt(300, 176, 40, 11, MADDER) +
    bolt(306, 156, 34, 10, INDIGO) +
    at(60, 210, worker(origin, 0, { near: [38, -80], far: [46, -70] }), 1) +
    at(238, 212, worker(origin, 1, { near: [24, -72], far: [30, -66], isMirrored: true }), 0.98)
  )
}

const velvetWorks: Craft = (origin) => {
  const PLUM = '#4f2c42'
  return (
    room({ wall: 'plaster', color: '#cdb48a', floor: '#7c5f46' }) +
    windowLight(22, 36, 44, 58) +
    // the draw loom, its cords gathered high above the silk
    shadow(196, 204, 104) +
    post(112, 22, 204, 11, DARK_WOOD) +
    post(280, 22, 204, 11, DARK_WOOD) +
    plank([104, 22, 184, 11], WOOD, 'down') +
    line(Array.from({ length: 23 }, (_, i) => `M${130 + i * 6} 33L${134 + i * 5.6} 84`).join(''), BRASS, 1.1, 'opacity=".85"') +
    plank([126, 84, 142, 12], PALE_WOOD, 'down') +
    line(Array.from({ length: 23 }, (_, i) => `M${134 + i * 5.6} 96L${130 + i * 6} 132`).join(''), LINEN, 1.1) +
    lit('M122 132H270L284 156H108Z', '#ecdcb0', 'down') +
    line(Array.from({ length: 24 }, (_, i) => `M${124 + i * 6.3} 132L${110 + i * 7.5} 156`).join(''), '#a88a4c', 0.8, 'opacity=".6"') +
    plank([100, 154, 192, 10], WOOD, 'down') +
    // finished velvet with a gold pomegranate
    lit('M116 162H276V202Q262 208 248 202T220 202T192 202T164 202T136 202Q124 206 116 202Z', PLUM) +
    [146, 196, 246].map((x) => line(`M${x} 194V188M${x - 8} 190Q${x - 10} 176 ${x} 170Q${x + 10} 176 ${x + 8} 190Q${x} 194 ${x - 8} 190`, BRASS, 1.8)).join('') +
    line('M306 60H352', DARK_WOOD, 5) +
    [316, 332, 346].map((x) => lit(`M${x - 5} 60C${x - 10} 84 ${x - 8} 104 ${x} 110C${x + 8} 104 ${x + 10} 84 ${x + 5} 60Z`, '#efdca4', 'round')).join('') +
    bolt(306, 206, 38, 12, PLUM) +
    bolt(312, 184, 34, 11, '#7a2f2a') +
    at(82, 208, worker(origin, 1, { near: [40, -62], far: [44, -70], apron: '#6a5a72' }), 1)
  )
}

const blossom = (x: number, y: number, r: number, c: string): string =>
  [0, 72, 144, 216, 288].map((a) => oval(x + r * 0.7 * Math.cos((a * Math.PI) / 180), y + r * 0.7 * Math.sin((a * Math.PI) / 180), r * 0.48, r * 0.48, c)).join('') + oval(x, y, r * 0.35, r * 0.35, BRASS)

const printed = (x: number, y: number, w: number, h: number, ground: string, flower: string): string =>
  drape(x, y, w, h, ground) +
  [0.18, 0.44, 0.7, 0.92].flatMap((t, row) => [0.25, 0.72].map((s) => blossom(x + w * (s + (row % 2 ? 0.08 : -0.04)), y + h * t * 0.92, 6, flower))).join('')

const chintzWorks: Craft = (origin) =>
  room({ wall: 'plaster', color: '#dcc298', floor: '#a58a62' }) +
  line('M0 34H360', '#5a4a34', 2.4) +
  `<g>${printed(18, 34, 62, 92, '#f1e5c8', MADDER)}${printed(92, 34, 60, 84, '#8f3a2a', '#f1e5c8')}${printed(222, 34, 60, 88, '#f1e5c8', INDIGO)}${printed(292, 34, 58, 94, '#2c3d63', '#e8c987')}</g>` +
  lantern(188, 40) +
  // the printing table: the pattern half done
  at(210, 198, worker(origin, 0, { near: [18, -59], far: [26, -60], lean: 8, isMirrored: true, tool: lit('M-9 -7H9V6H-9Z', WOOD) + line('M-5 -8Q0 -14 5 -8', DARK_WOOD, 3) }), 0.96) +
  table(96, 206, 190, 52) +
  lit('M104 146H278L282 156H100Z', '#f3e8cc', 'down') +
  [116, 136, 156, 176].map((x) => blossom(x, 151, 5, MADDER)).join('') +
  tub(312, 208, 42, 26, '#8f3a2a', CLAY) +
  jar(338, 212, 0.8, CLAY) +
  bolt(30, 210, 40, 10, '#f1e5c8')

const palmLeaves = (x: number, y: number, s = 1): string =>
  at(
    x,
    y,
    [-160, -130, -100, -70, -40, -15].map((a) => `<g transform="rotate(${a + 90})">${shape('M0 0C10 -16 8 -36 0 -52C-8 -36 -10 -16 0 0Z', '#5d7a42')}${line('M0 0V-48', '#36502a', 1.2)}</g>`).join(''),
    s,
  )

const arrackStill: Craft = (origin) =>
  // an open shed under palm thatch
  box([0, 0, 360, 160], 'url(#yd-sky)') +
  shape('M0 116C50 96 90 104 140 98S250 88 360 104V166H0Z', '#7f9a62') +
  palmLeaves(44, 96, 0.8) +
  line('M44 96Q40 126 46 160', '#7a5a34', 6) +
  palmLeaves(318, 86, 0.95) +
  line('M318 86Q326 122 320 160', '#7a5a34', 7) +
  box([0, 156, 360, 64], '#a58a5c') +
  box([0, 156, 360, 12], 'url(#yd-lid)', 'opacity=".35"') +
  post(22, 30, 206, 9, '#9a7a44') +
  post(338, 30, 206, 9, '#9a7a44') +
  hearth(76, 196, 96, 50, CLAY) +
  lit('M82 148C76 116 96 100 124 100C152 100 172 116 166 148Z', CLAY, 'round') +
  lit('M104 104C100 84 112 74 124 74C136 74 148 84 144 104Z', '#c98a5a', 'round') +
  // a bamboo pipe through a trough of water
  line('M134 84L262 128', '#6a5428', 9) +
  line('M134 83L262 127', '#c4a85c', 5.6) +
  line('M166 92L163 99M198 103L195 110M230 114L227 121', '#6a5428', 1.6) +
  tub(230, 196, 70, 46, '#7f9ca0', '#9a7a44') +
  line('M262 127V146', '#c4a85c', 5) +
  drip(262, 152, '#e8dcb0') +
  jar(276, 200, 1.1, CLAY) +
  jar(308, 208, 1.1, '#8a5236') +
  jar(334, 214, 0.9, CLAY) +
  sack(40, 212, 0.85, '#cdb88a', '#f2ead2') +
  // the thatch hangs over the front
  shape('M0 0H360V26L346 36L330 27L312 37L294 28L276 38L258 28L240 38L222 28L204 38L186 28L168 38L150 28L132 38L114 28L96 38L78 28L60 38L42 28L24 37L8 28L0 34Z', '#b0915a') +
  line(Array.from({ length: 30 }, (_, i) => `M${i * 12 + 4} 0L${i * 12 + 2} 27`).join(''), '#6a5028', 1.2, 'opacity=".5"') +
  steam(120, 66, 0.9) +
  at(194, 206, worker(origin, 0, { near: [26, -56], far: [32, -62], isMirrored: true, tool: line('M-6 -8L20 18', '#7a5a34', 3.6) }), 1)

const lacquerWorks: Craft = (origin) => {
  const bowl = (x: number, y: number, c: string) => lit(`M${x - 11} ${y - 10}H${x + 11}C${x + 10} ${y - 2} ${x + 5} ${y} ${x + 4} ${y}H${x - 4}C${x - 5} ${y} ${x - 10} ${y - 2} ${x - 11} ${y - 10}Z`, c, 'round') + line(`M${x - 10} ${y - 9.6}H${x + 10}`, BRASS, 1.4)
  const casket = (x: number, y: number, w: number, h: number, c: string) =>
    plank([x, y - h, w, h], c) + line(`M${x + 1} ${y - h * 0.62}H${x + w - 1}M${x + 1.5} ${y - h + 1.5}H${x + w - 1.5}`, BRASS, 1.3) + blossom(x + w * 0.36, y - h * 0.32, 5, '#d8b45c') + blossom(x + w * 0.68, y - h * 0.28, 3.6, '#d8b45c')
  return (
    box([0, 0, 360, 160], '#d9c8a0') +
    // paper screens with a garden glimpsed between them
    [8, 78, 218, 288]
      .map((x) => box([x, 24, 64, 130], '#f4ecd6') + line(`M${x + 21} 24V154M${x + 43} 24V154M${x} 56H${x + 64}M${x} 88H${x + 64}M${x} 120H${x + 64}`, '#6a4a2c', 1.4, 'opacity=".75"') + `<rect x="${x}" y="24" width="64" height="130" fill="none" stroke="#4a3018" stroke-width="4"/>`)
      .join('') +
    box([146, 24, 68, 130], 'url(#yd-sky)') +
    shape('M146 112C166 100 190 108 214 98V154H146Z', '#7c935c') +
    line('M160 130C168 106 184 96 192 66', '#4a3424', 5) +
    oval(192, 66, 22, 9, '#4c6a44') +
    oval(174, 88, 17, 7, '#567650') +
    box([0, 13, 360, 11], '#5a3a1e') +
    box([0, 154, 360, 66], '#c3b27c') +
    line('M0 170H360M0 192H360M60 154L30 220M180 154V220M300 154L330 220', '#6d7a48', 2, 'opacity=".6"') +
    box([0, 154, 360, 12], 'url(#yd-lid)', 'opacity=".35"') +
    // shelves of finished ware
    plank([226, 104, 116, 5], '#3a2016', 'down') +
    plank([226, 142, 116, 5], '#3a2016', 'down') +
    plank([224, 66, 5, 96], '#3a2016') +
    plank([340, 66, 5, 96], '#3a2016') +
    [246, 272, 298, 324].map((x, i) => bowl(x, 104, i % 2 ? '#22181a' : '#8a2a20')).join('') +
    casket(236, 142, 42, 26, '#22181a') +
    casket(290, 142, 42, 26, '#8a2a20') +
    table(110, 210, 112, 34, '#5a3420') +
    casket(142, 176, 56, 32, '#22181a') +
    bowl(212, 176, '#8a2a20') +
    jar(24, 206, 0.9, '#5a3a2a') +
    jar(320, 212, 0.9, '#3a2a24') +
    at(98, 208, worker(origin, 0, { near: [40, -58], far: [34, -46], tool: line('M-4 -10L10 6', '#d8b45c', 2.4) + shape('M8 4L15 10L11 11Z', '#22181a') }), 1)
  )
}

const CRAFTS: Record<WorkshopId, Craft> = {
  distillery,
  sugarMill,
  potashWorks,
  brewery,
  fishRacks,
  bakery,
  bodega,
  sugarRefinery,
  dyeWorks,
  tapestryWorks,
  soapWorks,
  glassWorks,
  carpetWorks,
  velvetWorks,
  chintzWorks,
  arrackStill,
  lacquerWorks,
}

/** The inside of a workshop on a ROOM_WIDTH by ROOM_HEIGHT canvas. */
export const craftArt = (workshopId: WorkshopId, origin: Origin): string => CRAFTS[workshopId](origin)
