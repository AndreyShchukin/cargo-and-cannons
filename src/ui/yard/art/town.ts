import type { PortId } from '../../../data/ports.ts'
import type { WorkshopId } from '../../../data/workshops.ts'
import { groupOf, SCENE_SPOTS } from '../../portSceneSpots.ts'
import { artPortOf } from '../../sceneStandIns.ts'
import { darker, figure, lighter, line, oval, shape } from '../../people/figure.ts'
import { lookOf } from '../../people/cast.ts'
import { crowdOf } from '../../people/origins.ts'
import { FRONT_SHARE, layoutFor, STREET, YARD_HEIGHT, YARD_WIDTH } from '../yardLayout.ts'
import { craftArt } from './crafts.ts'
import { LAND_HEIGHT, LAND_WIDTH, landArt } from './lands.ts'
import { MANORS } from '../../../data/realEstate.ts'
import {
  at,
  barrel,
  box,
  BRASS,
  crate,
  DARK_WOOD,
  LINEN,
  lit,
  plank,
  post,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  sack,
  shadow,
  WOOD,
} from './things.ts'
import { worker } from './worker.ts'

/**
 * The yard borrows its town from the port's own harbour picture: the sky and the skyline behind
 * it, the bricks and tiles, and the very warehouse the player sees from the quay.
 */
type TownPaint = {
  /** The picture's own colours and patterns, whose names all begin with `prefix`. */
  defs: string
  prefix: string
  backdrop: string
  warehouse: string
}

export const townPaintOf = (art: string): TownPaint => {
  const prefix = /id="([a-z]+)-sky"/i.exec(art)?.[1] ?? ''
  const defsEnd = art.indexOf('</defs>') + '</defs>'.length
  const town = art.indexOf(`<g id="${prefix}-mid">`)
  return {
    prefix,
    defs: art.slice(art.indexOf('<defs>'), defsEnd),
    backdrop: art.slice(defsEnd, town),
    warehouse: groupOf(art, '<g class="pa-b pa-b-work">'),
  }
}

type Build = 'gable' | 'tile' | 'flat'

const GABLED: readonly PortId[] = ['antwerp', 'gdansk', 'amsterdam', 'london', 'lubeck', 'bergen', 'arkhangelsk']
const FLAT: readonly PortId[] = ['alexandria', 'mocha', 'hormuz', 'surat']

const buildOf = (portId: PortId): Build =>
  GABLED.includes(portId) ? 'gable' : FLAT.includes(portId) ? 'flat' : 'tile'

const WALLS: Record<Build, readonly [string, string, string]> = {
  gable: ['#a8543c', '#d8c69c', '#7a8a68'],
  tile: ['#e0cfa4', '#d8ab84', '#c9d0be'],
  flat: ['#d9c49a', '#cbb086', '#e2d2ac'],
}

const ROOF = '#a5532f'

/** A roof over a wall `w` wide whose top is at `y`, in the way of the country. */
const roof = (paint: TownPaint, build: Build, x: number, y: number, w: number, color: string): string => {
  const p = paint.prefix
  if (build === 'flat') {
    return (
      plank([x - 3, y - 9, w + 6, 10], lighter(color, 0.2)) +
      Array.from({ length: Math.floor(w / 14) }, (_, i) => box([x + 3 + i * 14, y - 15, 7, 7], lighter(color, 0.1))).join('')
    )
  }
  if (build === 'gable') {
    const step = w / 9
    const rise = Math.min(13, w / 6)
    const stairs = [0, 1, 2, 3].map((i) => `V${y - rise * (i + 1)}H${(x + step * (i + 1)).toFixed(1)}`).join('')
    const down = [3, 2, 1, 0].map((i) => `H${(x + w - step * i).toFixed(1)}V${y - rise * i}`).join('')
    const d = `M${x} ${y}${stairs}${down}Z`
    return (
      shape(d, color) +
      shape(d, `url(#${p}-brick)`) +
      shape(d, `url(#${p}-shade)`) +
      [0, 1, 2, 3].map((i) => box([x + step * i - 1, y - rise * (i + 1) - 2, step + 2, 3], '#e8dfcc') + box([x + w - step * (i + 1) - 1, y - rise * (i + 1) - 2, step + 2, 3], '#cfc4aa')).join('') +
      box([x + step * 4 - 1, y - rise * 4 - 2, step + 2, 3], '#e8dfcc')
    )
  }
  const rise = Math.min(34, w * 0.26)
  const d = `M${x - 9} ${y + 3}L${x + w * 0.12} ${y - rise}H${x + w * 0.88}L${x + w + 9} ${y + 3}Z`
  return (
    shape(d, ROOF) +
    shape(d, `url(#${p}-tile)`) +
    shape(d, `url(#${p}-roofg)`) +
    box([x - 9, y + 2, w + 18, 4], darker(ROOF, 0.4)) +
    line(`M${x + w * 0.12} ${y - rise}H${x + w * 0.88}`, lighter(ROOF, 0.2), 2.4)
  )
}

const wall = (paint: TownPaint, build: Build, x: number, y: number, w: number, color: string): string => {
  const p = paint.prefix
  const h = STREET - y
  const marks = build === 'gable' ? 'brick' : build === 'flat' ? 'ashlar' : undefined
  return (
    box([x, y, w, h], color) +
    (marks ? box([x, y, w, h], `url(#${p}-${marks})`) : '') +
    box([x, y, w, h], `url(#${p}-damp)`) +
    box([x, y, w, h], `url(#${p}-shade)`) +
    line(`M${x + 0.5} ${y}V${STREET}M${x + w - 0.5} ${y}V${STREET}`, '#140a04', 1, 'opacity=".4"')
  )
}

/** A window: lit and open when somebody lives there, shuttered when the house stands empty. */
const houseWindow = (paint: TownPaint, x: number, y: number, isLived: boolean): string => {
  const w = 14
  const h = 22
  return (
    box([x - 2, y - 2, w + 4, h + 4], '#e8dfcc') +
    (isLived
      ? box([x, y, w, h], '#f2c566') +
        box([x, y, w, h], `url(#${paint.prefix}-leaded)`) +
        line(`M${x + w / 2} ${y}V${y + h}M${x} ${y + 8}H${x + w}`, '#e8dfcc', 1.6) +
        box([x - 9, y, 7, h], '#5d7048') +
        box([x + w + 2, y, 7, h], '#4c5e3a')
      : box([x, y, w, h], '#6a4a30') +
        line(`M${x + w / 2} ${y}V${y + h}M${x} ${y + 5}H${x + w}M${x} ${y + 11}H${x + w}M${x} ${y + 17}H${x + w}`, '#3a2414', 1.2)) +
    box([x - 4, y + h + 2, w + 8, 3], '#e8dfcc') +
    (isLived ? [0, 5, 10, 15].map((dx) => oval(x + dx, y + h + 1, 2.6, 2.2, dx % 2 ? '#a5452f' : '#5f7a3e')).join('') : '')
  )
}

const HOUSE_HEIGHTS = [172, 196, 158] as const

const house = (paint: TownPaint, build: Build, index: number, x: number, w: number, isOwned: boolean): string => {
  const y = STREET - (HOUSE_HEIGHTS[index] ?? 172)
  const color = WALLS[build][index] ?? WALLS[build][0]
  const middle = x + w / 2
  const left = x + w * 0.27 - 7
  const right = x + w * 0.73 - 7
  const floors = [y + 18, y + 64]
  return (
    wall(paint, build, x, y, w, color) +
    roof(paint, build, x, y, w, color) +
    floors.flatMap((top) => [houseWindow(paint, left, top, isOwned), houseWindow(paint, right, top, isOwned)]).join('') +
    shape(`M${middle - 13} ${STREET}V${STREET - 34}A13 13 0 0 1 ${middle + 13} ${STREET - 34}V${STREET}Z`, '#e0d5bc') +
    shape(`M${middle - 10} ${STREET}V${STREET - 34}A10 10 0 0 1 ${middle + 10} ${STREET - 34}V${STREET}Z`, isOwned ? '#5d3a20' : '#4a3a2c') +
    line(`M${middle} ${STREET - 43}V${STREET}`, '#1a0e06', 1, 'opacity=".5"') +
    (isOwned
      ? oval(middle + 19, STREET - 44, 16, 15, 'url(#yd-glow)') + box([middle + 16, STREET - 49, 6, 9], '#f6cf6a') + box([middle + 15, STREET - 51, 8, 2.4], '#2e2620')
      : line(`M${middle - 12} ${STREET - 32}L${middle + 12} ${STREET - 14}M${middle + 12} ${STREET - 32}L${middle - 12} ${STREET - 14}`, '#9a7044', 4))
  )
}

/** A board on a post, telling that the thing behind it can be bought. */
const saleBoard = (x: number, y: number): string =>
  shadow(x, y, 20) +
  post(x, y - 52, y, 6) +
  `<g transform="rotate(-3 ${x} ${y - 44})">` +
  plank([x - 40, y - 56, 80, 22], '#c79a62', 'down') +
  `<rect x="${x - 40}" y="${y - 56}" width="80" height="22" fill="none" stroke="#5a3a1e" stroke-width="1.6"/>` +
  `<text x="${x}" y="${y - 40}" text-anchor="middle" font-family="Georgia, serif" font-size="14" font-weight="700" fill="#3a2212">на продаж</text></g>`

export type YardWorkshop = { id: WorkshopId; level: number; isOwned: boolean; isWorking: boolean }

const workshopFront = (paint: TownPaint, portId: PortId, shop: YardWorkshop, x: number, w: number): string => {
  const build = buildOf(portId)
  const h = w * FRONT_SHARE
  const top = STREET - h
  const color = WALLS[build][build === 'gable' ? 0 : 1]
  const edge = 12
  const crown = top - 34
  const sign = x + w / 2
  return (
    wall(paint, build, x - edge, crown, w + edge * 2, color) +
    roof(paint, build === 'gable' ? 'tile' : build, x - edge, crown, w + edge * 2, color) +
    // each rebuilding adds a dormer to the roof
    Array.from({ length: shop.level }, (_, i) => {
      const cx = x + (w * (i + 1)) / (shop.level + 1)
      return build === 'flat'
        ? at(cx, crown - 9, plank([-13, -16, 26, 17], lighter(color, 0.1)) + shape('M-6 1V-6A6 6 0 0 1 6 -6V1Z', '#3a2a1c'))
        : at(cx, crown - 6, plank([-10, -16, 20, 17], lighter(color, 0.2)) + box([-5, -12, 10, 12], '#3a3a3c') + lit('M-15 -14L0 -28L15 -14Z', darker(ROOF, 0.15), 'down'))
    }).join('') +
    `<svg x="${x}" y="${top}" width="${w}" height="${h}" viewBox="0 0 ${ROOM_WIDTH} ${ROOM_HEIGHT}"${shop.isOwned && !shop.isWorking ? ' class="yard-idle"' : ''}>${craftArt(shop.id, crowdOf(portId))}</svg>` +
    // timber around the open front, and its two doors thrown back
    plank([x - 7, top - 9, w + 14, 11], DARK_WOOD, 'down') +
    post(x - 2, top, STREET, 8, DARK_WOOD) +
    post(x + w + 2, top, STREET, 8, DARK_WOOD) +
    plank([x - edge, STREET - 3, w + edge * 2, 6], '#a89878', 'down') +
    (shop.isOwned ? line(`M${sign} ${crown}V${crown - 74}`, '#4a3018', 3) + `<g>${lit(`M${sign + 1} ${crown - 74}Q${sign + 16} ${crown - 80} ${sign + 30} ${crown - 72}T${sign + 48} ${crown - 70}V${crown - 50}Q${sign + 36} ${crown - 56} ${sign + 24} ${crown - 52}T${sign + 1} ${crown - 54}Z`, '#8f3a2a')}</g>` : saleBoard(x + w - 34, STREET + 26))
  )
}

export type YardState = {
  portId: PortId
  workshops: readonly YardWorkshop[]
  houses: number
  hasManor: boolean
  /** 0 without a warehouse, else its level. */
  warehouseLevel: number
  /** How full the warehouse is, 0 to 1. */
  fill: number
  /** The steward's name; undefined while the desk is empty. */
  steward: string | undefined
}

/** Goods before the warehouse doors: the fuller it is, the more of them. */
const GOODS_OUTSIDE = [
  (x: number) => crate(x + 4, STREET + 34, 40, 30),
  (x: number) => barrel(x + 66, STREET + 36, 28, 36),
  (x: number) => sack(x + 98, STREET + 36, 1),
  (x: number) => crate(x + 10, STREET + 4, 30, 24),
  (x: number) => sack(x + 122, STREET + 38, 1.05, '#bda274'),
  (x: number) => barrel(x + 150, STREET + 34, 28, 36),
  (x: number) => crate(x + 168, STREET + 36, 42, 32),
  (x: number) => crate(x + 174, STREET + 4, 30, 26),
]

const warehouseFront = (paint: TownPaint, state: YardState, x: number, w: number): string => {
  const spot = SCENE_SPOTS[artPortOf(state.portId)].workshops
  // The harbour's warehouse, brought nearer; a tall northern one keeps under the ribbons.
  const scale = Math.min((w - 20) / spot.w, 316 / spot.h)
  const left = x + (w - spot.w * scale) / 2
  const count = state.fill === 0 ? 0 : Math.ceil(state.fill * GOODS_OUTSIDE.length)
  const goodsAt = x + (w - 210) / 2
  return (
    `<g transform="translate(${left - spot.x * scale} ${STREET - 400 * scale}) scale(${scale})">${paint.warehouse}</g>` +
    (state.warehouseLevel > 0
      ? // back rows first, so the front ones overlap them
        [3, 7, 0, 1, 2, 4, 5, 6].filter((i) => i < count).map((i) => GOODS_OUTSIDE[i]?.(goodsAt) ?? '').join('')
      : saleBoard(x + w / 2 + 54, STREET + 30))
  )
}

const land = (state: YardState, x: number, w: number): string => {
  const h = (w * LAND_HEIGHT) / LAND_WIDTH
  const pales = Math.floor(w / 13)
  return (
    `<svg x="${x}" y="${STREET - h}" width="${w}" height="${h}" viewBox="0 0 ${LAND_WIDTH} ${LAND_HEIGHT}">${landArt(MANORS[state.portId].good, state.hasManor)}</svg>` +
    line(`M${x} ${STREET - 11}H${x + w}M${x} ${STREET - 3}H${x + w}`, '#6a4a2a', 3) +
    line(Array.from({ length: pales }, (_, i) => `M${(x + 6 + i * 13).toFixed(1)} ${STREET - 17}V${STREET + 3}`).join(''), '#8a6640', 4) +
    (state.hasManor ? '' : saleBoard(x + w - 48, STREET - 26))
  )
}

const ledger = shape('M-24 -4L-2 -8V4L-26 8ZM24 -4L2 -8V4L26 8Z', '#f1e6c8') + line('M-20 -1L-5 -4M-21 3L-5 0M20 -1L5 -4M21 3L5 0', '#8a744c', 1.1) + line('M0 -8V4', '#8a744c', 1.6)

/** The steward's desk in the street, under its awning; the chair is empty until one is hired. */
const stewardDesk = (state: YardState, cx: number): string => {
  const base = 546
  const top = base - 42
  return (
    shadow(cx, base, 104) +
    post(cx - 78, 414, base - 6, 6) +
    post(cx + 78, 414, base - 6, 6) +
    (state.steward
      ? `<svg x="${cx - 48}" y="${top - 93}" width="96" height="98" viewBox="0 20 400 408">${figure('yardsteward', lookOf('steward', state.steward, state.portId))}</svg>`
      : plank([cx - 22, top - 44, 6, 48], DARK_WOOD, 'round') + plank([cx + 16, top - 44, 6, 48], DARK_WOOD, 'round') + plank([cx - 22, top - 42, 44, 9], WOOD, 'down') + plank([cx - 22, top - 26, 44, 7], WOOD, 'down')) +
    // the desk, with a cloth, the books and the ink
    plank([cx - 82, top, 164, 42], '#6b4429', 'down') +
    [-74, -22, 30].map((dx) => `<rect x="${cx + dx}" y="${top + 9}" width="44" height="25" rx="2" fill="none" stroke="#2e1a0a" stroke-opacity=".5" stroke-width="1.6"/>`).join('') +
    plank([cx - 88, top - 7, 176, 9], '#9a6a40', 'down') +
    (state.steward
      ? at(cx, top - 10, ledger, 1.05)
      : plank([cx - 22, top - 17, 44, 10], '#7a3326', 'down') + box([cx - 20, top - 10, 40, 2], '#f1e6c8')) +
    plank([cx - 72, top - 15, 30, 8], '#4c5e3a', 'down') +
    plank([cx - 69, top - 22, 26, 7], '#7a3326', 'down') +
    lit(`M${cx + 50} ${top - 7}V${top - 17}H${cx + 62}V${top - 7}Z`, '#2e2a28', 'round') +
    line(`M${cx + 57} ${top - 15}L${cx + 68} ${top - 38}`, '#f1ead8', 2.6) +
    [70, 76].map((dx, i) => box([cx + dx, top - 11 - i * 3, 9, 4], BRASS)).join('') +
    // the awning
    [0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => {
        const ridge = cx - 76 + i * 19
        const hem = cx - 92 + i * 23
        return lit(`M${ridge} 398H${ridge + 19}L${hem + 23} 418Q${hem + 11.5} 426 ${hem} 418Z`, i % 2 ? LINEN : '#8f3a2a', 'down')
      })
      .join('')
  )
}

/** A porter on his way to the warehouse with a sack on his shoulder. */
const porter = (portId: PortId): string =>
  worker(crowdOf(portId), 1, {
    near: [16, -84],
    far: [12, -58],
    isStill: true,
    tool: at(-14, 2, sack(0, 0, 0.95), 1, -78),
  })

/** The part of the picture that never moves: the sky, the skyline and the street. */
export const yardBackdrop = (paint: TownPaint): string => {
  const p = paint.prefix
  const street = YARD_HEIGHT - STREET + 14
  return (
    paint.defs +
    // brought a step nearer, so the skyline still meets the lower street
    `<g transform="translate(${-YARD_WIDTH * 0.03} 0) scale(1.06)">${paint.backdrop}</g>` +
    box([0, STREET - 14, YARD_WIDTH, street], `url(#${p}-street)`) +
    box([0, STREET - 14, YARD_WIDTH, street], `url(#${p}-cobble)`) +
    `<g transform="translate(0 ${STREET + 40}) scale(1.9)">${box([0, 0, YARD_WIDTH, 60], `url(#${p}-cobble)`)}</g>` +
    box([0, STREET - 14, YARD_WIDTH, 26], 'url(#yd-lid)', 'opacity=".5"') +
    `<rect width="${YARD_WIDTH}" height="${YARD_HEIGHT}" filter="url(#${p}-grain)" opacity=".22"/>`
  )
}

const zone = (name: string, art: string): string => `<g class="yard-z yard-z-${name}">${art}</g>`

const housesRow = (paint: TownPaint, state: YardState): string => {
  const { x, w } = layoutFor(state.workshops.length).houses
  const each = w / 3
  return (
    [0, 1, 2].map((i) => house(paint, buildOf(state.portId), i, x + i * each, each, i < state.houses)).join('') +
    (state.houses < 3 ? saleBoard(x + 48, STREET + 30) : '')
  )
}

const warehouseHere = (paint: TownPaint, state: YardState): string => {
  const { x, w } = layoutFor(state.workshops.length).warehouse
  return warehouseFront(paint, state, x, w)
}

/** The warehouse or the houses alone, for a closer look. */
export const yardZone = (paint: TownPaint, state: YardState, name: 'warehouse' | 'houses'): string =>
  name === 'warehouse' ? warehouseHere(paint, state) : housesRow(paint, state)

/** Everything the player can own here, as it stands today. */
export const yardFront = (paint: TownPaint, state: YardState): string => {
  const layout = layoutFor(state.workshops.length)
  return (
    zone('land', land(state, layout.land.x, layout.land.w)) +
    zone('houses', housesRow(paint, state)) +
    layout.workshops
      .map((span, i) => {
        const shop = state.workshops[i]
        return shop ? zone(shop.id, workshopFront(paint, state.portId, shop, span.x, span.w)) : ''
      })
      .join('') +
    zone('warehouse', warehouseHere(paint, state)) +
    (state.warehouseLevel > 0 ? at(layout.warehouse.x - 26, STREET + 66, porter(state.portId)) : '') +
    zone('steward', stewardDesk(state, layout.steward))
  )
}
