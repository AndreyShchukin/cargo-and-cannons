import { darker, lighter, line, oval, shape } from '../../people/figure.ts'
import type { Origin } from '../../people/origins.ts'
import { shadow } from './things.ts'

type Point = readonly [x: number, y: number]

type Dress = {
  skin: string
  hair: string
  shirt: string
  legs: string
  hat: 'cap' | 'kerchief' | 'turban' | 'headcloth' | 'topknot' | 'straw'
  hatColor: string
  /** A long robe or a wrapped cloth instead of breeches. */
  isRobed?: boolean
}

/** How working people of each origin dress; two looks each, so a pair is not twins. */
const DRESSES: Record<Origin, readonly [Dress, Dress]> = {
  north: [
    { skin: '#dcab86', hair: '#6e4a2a', shirt: '#6f7f86', legs: '#4a4438', hat: 'cap', hatColor: '#6a3a2a' },
    { skin: '#e3b792', hair: '#a9793f', shirt: '#a8916a', legs: '#54483a', hat: 'straw', hatColor: '#c9a869' },
  ],
  south: [
    { skin: '#c98f66', hair: '#33211a', shirt: '#d8c9a4', legs: '#5a4a38', hat: 'kerchief', hatColor: '#8a3f2a' },
    { skin: '#d6a07a', hair: '#4a2f1c', shirt: '#7d7f55', legs: '#4a3c30', hat: 'straw', hatColor: '#c9a869' },
  ],
  levant: [
    { skin: '#bd8357', hair: '#2a1c14', shirt: '#8a4a34', legs: '#8f8468', hat: 'turban', hatColor: '#e6dcc4' },
    { skin: '#a9744c', hair: '#33241a', shirt: '#56707a', legs: '#7a6a50', hat: 'turban', hatColor: '#c9a659' },
  ],
  india: [
    { skin: '#8f5f3f', hair: '#1c1412', shirt: '#e0d3b4', legs: '#e0d3b4', hat: 'turban', hatColor: '#a5562f', isRobed: true },
    { skin: '#7d5236', hair: '#1c1412', shirt: '#b98a3e', legs: '#d9caa6', hat: 'turban', hatColor: '#e6dcc4', isRobed: true },
  ],
  malay: [
    { skin: '#a46f48', hair: '#1c1412', shirt: '#6a7a50', legs: '#7a3f2c', hat: 'headcloth', hatColor: '#8a3f2a', isRobed: true },
    { skin: '#b07a50', hair: '#241812', shirt: '#c2ab7c', legs: '#4a5a66', hat: 'headcloth', hatColor: '#4a5a66', isRobed: true },
  ],
  china: [
    { skin: '#dcae82', hair: '#1c1614', shirt: '#4f6470', legs: '#3e4a50', hat: 'straw', hatColor: '#c9a869' },
    { skin: '#d3a274', hair: '#1c1614', shirt: '#8a7a55', legs: '#4a4438', hat: 'topknot', hatColor: '#1c1614' },
  ],
  japan: [
    { skin: '#dcae82', hair: '#1c1614', shirt: '#4a5a72', legs: '#4a4438', hat: 'topknot', hatColor: '#1c1614', isRobed: true },
    { skin: '#e0b48a', hair: '#1c1614', shirt: '#7a6a50', legs: '#3a3630', hat: 'headcloth', hatColor: '#e0d8c4', isRobed: true },
  ],
}

const HATS: Record<Dress['hat'], (color: string) => string> = {
  cap: (c) =>
    shape('M-9 -89C-11 -100 -3 -104 3 -102C9 -101 11 -95 10 -89Z', c) +
    shape('M-10 -91H11V-87H-10Z', darker(c, 0.3)),
  kerchief: (c) =>
    shape('M-10 -88C-11 -101 10 -102 10 -89Z', c) + shape('M-9 -90L-17 -86L-14 -81L-8 -86Z', darker(c, 0.25)),
  turban: (c) =>
    shape('M-12 -89C-14 -100 -4 -105 1 -104C9 -104 14 -96 11 -88C4 -92 -5 -92 -12 -89Z', c) +
    line('M-11 -92C-4 -99 5 -100 11 -95M-9 -97C-2 -102 5 -102 9 -100', darker(c, 0.4), 1.2, 'opacity=".6"'),
  headcloth: (c) =>
    shape('M-10 -88C-11 -99 9 -100 10 -89C3 -92 -4 -92 -10 -88Z', c) + shape('M-9 -91L-15 -96L-12 -88Z', darker(c, 0.2)),
  topknot: (c) =>
    shape('M-10 -86C-12 -98 -4 -100 2 -99L4 -95C-2 -95 -6 -92 -7 -84Z', c) + oval(-4, -101, 4, 3, c),
  straw: (c) =>
    shape('M-8 -90C-8 -102 8 -102 9 -90Z', c) +
    oval(0, -90, 17, 3.8, c) +
    line('M-16 -89C-6 -86 7 -86 16 -89', darker(c, 0.45), 1.5) +
    line('M-8 -92H9', darker(c, 0.5), 2),
}

export type Pose = {
  /** Where each hand is, from the feet at (0, 0); the worker looks to the right. */
  near: Point
  far: Point
  /** Drawn in the near hand, around the hand's own place; moves with the arm. */
  tool?: string
  /** Bent over the work, in degrees. */
  lean?: number
  isMirrored?: boolean
  isStill?: boolean
  apron?: string
}

/** An arm from the shoulder through a natural elbow to the hand. */
const armTo = ([sx, sy]: Point, [hx, hy]: Point, sleeve: string, skin: string): string => {
  const reach = Math.hypot(hx - sx, hy - sy)
  const slack = Math.sqrt(Math.max(0, 34 * 34 - reach * reach)) / 2
  const ex = (sx + hx) / 2 - ((hy - sy) / (reach || 1)) * slack * (hx > sx ? -0.4 : 0.4)
  const ey = (sy + hy) / 2 + (Math.abs(hx - sx) / (reach || 1)) * slack
  return (
    line(`M${ex} ${ey}L${hx} ${hy}`, skin, 5.4) +
    line(`M${sx} ${sy}L${ex} ${ey}`, sleeve, 8.4) +
    line(`M${sx - 1} ${sy - 2}L${ex - 1} ${ey - 2}`, lighter(sleeve, 0.35), 1.6, 'opacity=".5"') +
    oval(hx, hy, 3.6, 3.4, skin)
  )
}

/** A working man or woman about 100 units tall, feet at (0, 0). */
export const worker = (origin: Origin, which: 0 | 1, pose: Pose): string => {
  const d = DRESSES[origin][which]
  const dark = darker(d.skin, 0.35)
  const legs = d.isRobed
    ? shape('M-12 -46H12L14 -12Q0 -8 -13 -12Z', d.legs) +
      line('M-4 -42L-6 -12M4 -42L6 -11', darker(d.legs, 0.4), 1.3, 'opacity=".5"') +
      line('M-6 -12V-2M6 -12V-2', d.skin, 5) +
      line('M-7 -1H-1M5 -1H11', darker(WALNUT, 0.1), 3)
    : line('M-5 -46L-7 -22M5 -46L7 -22', d.legs, 10) +
      line('M-7 -22V-4M7 -22V-4', darker(LINEN_HOSE, 0.12), 6) +
      line('M-8 -1.6H0M6 -1.6H14', WALNUT, 4)
  const torso = 'M-11 -76C-5 -80 6 -80 12 -76C15 -66 13 -56 12 -44H-12C-14 -56 -14 -66 -11 -76Z'
  const apron = pose.apron
    ? shape('M-7 -70H9L11 -46L13 -20Q2 -16 -9 -20L-9 -46Z', pose.apron) +
      line('M-12 -48H12', darker(pose.apron, 0.4), 1.6) +
      line('M-3 -42L-4 -21M5 -42L6 -20', darker(pose.apron, 0.4), 1, 'opacity=".45"')
    : shape('M-12.6 -49H12.6V-44H-12.6Z', darker(d.shirt, 0.5))
  const head =
    shape('M-3 -84H5V-75Q1 -72 -3 -75Z', dark) +
    shape('M-8 -90C-8 -99 9 -100 9.5 -90L12 -86L9.5 -84C9.5 -78 5 -76.5 1 -77C-5 -77 -8 -82 -8 -90Z', d.skin) +
    shape('M-8 -90C-8 -82 -5 -77 1 -77C-1 -82 -2 -87 -3 -92Z', dark, 'opacity=".4"') +
    oval(-3, -87, 1.9, 2.8, dark, 'opacity=".7"') +
    oval(6, -89, 1.1, 1.3, '#1a0e06') +
    line('M3.6 -91.6L8.4 -91.8', d.hair, 1.4) +
    (which === 0
      ? shape('M-6 -84C-4 -79 0 -80 5 -82L10 -82C10 -75 5 -72.5 1 -73C-4 -74 -6 -79 -6 -84Z', d.hair)
      : line('M5.5 -81.4H9.4', dark, 1.3))
  const body =
    `<g transform="rotate(${pose.lean ?? 0} 0 -46)">` +
    armTo([8, -71], pose.far, darker(d.shirt, 0.3), dark) +
    shape(torso, d.shirt) +
    shape('M3 -79C10 -78 15 -72 13.5 -56L12 -44H4Z', '#1a0e06', 'opacity=".22"') +
    apron +
    head +
    HATS[d.hat](d.hatColor) +
    `<g class="${pose.isStill ? '' : 'yard-arm'}" style="transform-origin:-6px -71px">${armTo([-6, -71], pose.near, d.shirt, d.skin)}${pose.tool ? `<g transform="translate(${pose.near[0]} ${pose.near[1]})">${pose.tool}</g>` : ''}</g></g>`
  return `<g${pose.isMirrored ? ' transform="scale(-1 1)"' : ''}>${shadow(1, 0, 22)}${legs}${body}</g>`
}

const WALNUT = '#3a2616'
const LINEN_HOSE = '#c2b190'
