import {
  BROADSIDE_ARC,
  FORT_RADIUS,
  FORT_RANGE,
  RANGE_SPREAD,
  type ShotKind,
  ALLY_LEAVING_SECONDS,
} from '../../data/liveBattle.ts'
import {
  BROADSIDES,
  aimOf,
  beamOf,
  foeShip,
  foeShips,
  foesAfloat,
  gunsManned,
  gunsOn,
  inArc,
  isAllySeen,
  markOf,
  nearestFoe,
  outAtOf,
  outOf,
  targetOf,
  reachOf,
  reloadTime,
  spreadOf,
  turnBetween,
  type Ball,
  type Broadside,
  type Fort,
  type LiveBattle,
  type Vessel,
} from '../../engine/liveBattle.ts'
import { BUILDS } from '../ships/shipBuilds.ts'
import { ALLY_LOOKS, type ShipLook } from '../ships/shipLooks.ts'

/** Where the camera stands: the sea point under the anchor, the zoom, and the turn (bow always up). */
export type Camera = { x: number; y: number; scale: number; turn: number }

const SEA = '#7f948b'
const SEA_DEEP = '#5f736d'
const FOAM = 'rgba(246, 239, 220, 0.22)'
const DEG = Math.PI / 180

/** Our gunnery is inked in gilt, the foe's in brick, so it is plain at a glance whose shot is whose. */
const GILT = '232, 196, 110'
const PALE = '246, 236, 210'
const BRICK = '138, 58, 30'
const IRON = '#1d1a17'
const CANVAS = '#efe6d4'

/** Seconds a ship sunk in the middle of the fight takes to go from sight. */
export const SINK_SECONDS = 2

/** Share of the longer hull the lashed camera's radius takes in: above 0.5 leaves sea at bow and stern. */
const LASHED_VIEW = 0.62

/** The camera this frame: our bow up, the foe in view, eased towards so it never jumps. */
export const followCamera = (
  battle: LiveBattle,
  previous: Camera | undefined,
  width: number,
  height: number,
): Camera => {
  const { us } = battle
  const them = foeShip(battle, nearestFoe(battle) ?? 0)
  const lashed = battle.grapple ? foeShip(battle, battle.grapple.with) : undefined
  const other = lashed ?? them
  const d = Math.hypot(other.x - us.x, other.y - us.y)
  // Lashed together, the camera comes down close over the two decks, with the whole board in view.
  // Both hulls whole from bow to stern, so the fight on the two decks is seen at a glance.
  const longest = lashed ? Math.max(us.length, lashed.length) : 0
  // Bow up, the two beams run across the screen and the hulls' length up it.
  const radius = lashed ? Math.max(26, d * 0.5 + 12) : Math.min(520, Math.max(150, d * 0.55 + 60))
  const along = lashed ? Math.max(radius, longest * LASHED_VIEW) : radius
  const scale = Math.min(width / (2 * radius), (height * 0.82) / (2 * along))
  const lead = lashed ? 0.5 : d < radius * 1.8 ? 0.4 : 0
  // Bow up, always: lashed side by side, the board's columns then run across the screen.
  const turn = -(us.heading + Math.PI / 2)
  // Lashed together, the decks sit midway between the board's title above and its orders below.
  const lift = lashed ? (height * 0.03) / scale : 0
  const target: Camera = {
    x: us.x + (other.x - us.x) * lead + Math.sin(turn) * lift,
    y: us.y + (other.y - us.y) * lead + Math.cos(turn) * lift,
    scale,
    turn,
  }
  if (!previous) return target
  const ease = 0.12
  return {
    x: previous.x + (target.x - previous.x) * ease,
    y: previous.y + (target.y - previous.y) * ease,
    scale: previous.scale + (target.scale - previous.scale) * ease,
    turn: previous.turn + turnBetween(previous.turn, target.turn),
  }
}

/** The screen point of a sea point. */
export const toScreen = (
  camera: Camera,
  width: number,
  height: number,
  x: number,
  y: number,
): { x: number; y: number } => {
  const dx = (x - camera.x) * camera.scale
  const dy = (y - camera.y) * camera.scale
  const c = Math.cos(camera.turn)
  const s = Math.sin(camera.turn)
  return { x: width / 2 + dx * c - dy * s, y: height * 0.55 + dx * s + dy * c }
}

type Looks = { ours: ShipLook; theirs: ShipLook }

/** Draws one frame of the battle. */
export const drawBattle = (
  ctx: CanvasRenderingContext2D,
  battle: LiveBattle,
  camera: Camera,
  width: number,
  height: number,
  looks: Looks,
  fade: number,
): void => {
  ctx.save()
  ctx.fillStyle = SEA
  ctx.fillRect(0, 0, width, height)
  ctx.translate(width / 2, height * 0.55)
  ctx.rotate(camera.turn)
  ctx.scale(camera.scale, camera.scale)
  ctx.translate(-camera.x, -camera.y)

  drawWaves(ctx, battle, camera, width, height)
  const afloat = foesAfloat(battle)
  const ships = foeShips(battle)
  for (const index of afloat) drawWake(ctx, ships[index] ?? battle.them)
  drawWake(ctx, battle.us)
  const friends = (battle.allies ?? []).filter((ally) => isAllySeen(battle, ally))
  for (const { ship } of friends) drawWake(ctx, ship)
  const px = 1 / camera.scale
  const guides = gunneryGuides(battle)
  drawGunneryUnder(ctx, battle, guides, px)
  if (battle.fort) drawFort(ctx, battle.fort)
  ships.forEach((ship, index) => {
    const out = outOf(battle, index)
    // A ship sunk before the end goes down over the same moments as the last one at the end.
    const sinkFade =
      out === 'sunk'
        ? Math.max(0, 1 - (battle.time - (outAtOf(battle, index) ?? battle.time)) / SINK_SECONDS)
        : 1
    const sinking = out === 'sunk' || (index === 0 && battle.end === 'sunk')
    const shown = out === 'sunk' ? Math.min(sinkFade, index === 0 && battle.end === 'sunk' ? fade : 1) : 1
    if (sinking && shown <= 0) return
    if (sinking) drawSinking(ctx, ship, shown)
    // A ship taken or struck sits low and pale, her fight over.
    ctx.globalAlpha = sinking ? shown : out === 'captured' ? 0.65 : 1
    drawShip(ctx, ship, looks.theirs, battle.wind, battle.time, sinking ? 0.7 + 0.3 * shown : 1)
    ctx.globalAlpha = 1
  })
  for (const { ship, colours, leftAt } of friends) {
    ctx.globalAlpha = leavingFade(battle.time, leftAt)
    drawShip(ctx, ship, ALLY_LOOKS[colours], battle.wind, battle.time)
    ctx.globalAlpha = 1
    if (leftAt === undefined) drawFriendBar(ctx, ship, camera.turn)
  }
  drawShip(ctx, battle.us, looks.ours, battle.wind, battle.time)
  if (battle.grapple) drawGrapnels(ctx, battle)
  drawGunneryOver(ctx, guides, px)
  drawBallCourses(ctx, battle, px)
  drawBalls(ctx, battle, px)
  drawFlashes(ctx, battle)
  ctx.restore()

  // A soft vignette, like the edge of an old chart.
  const glow = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.3,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.75,
  )
  glow.addColorStop(0, 'rgba(0,0,0,0)')
  glow.addColorStop(1, 'rgba(40, 30, 18, 0.45)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)
  drawFoeMarkers(ctx, battle, (x, y) => toScreen(camera, width, height, x, y), width, height)
}

/** How much of an ally is left to see: all of her in the fight, less and less as she draws off. */
export const leavingFade = (time: number, leftAt: number | undefined): number =>
  leftAt === undefined ? 1 : Math.max(0, 1 - (time - leftAt) / ALLY_LEAVING_SECONDS)

/** What is left of a friend's hull, in gilt, so that she is told from the foe at a glance. */
const drawFriendBar = (ctx: CanvasRenderingContext2D, ship: Vessel, turn: number): void => {
  const width = 36
  ctx.save()
  ctx.translate(ship.x, ship.y)
  ctx.rotate(-turn)
  ctx.translate(-width / 2, -ship.length * 0.62)
  ctx.fillStyle = 'rgba(29, 26, 23, 0.72)'
  ctx.fillRect(-1.5, -1.5, width + 3, 7)
  ctx.fillStyle = `rgb(${GILT})`
  ctx.fillRect(0, 0, width * Math.max(0, ship.hull / ship.maxHull), 4)
  ctx.restore()
}

/** Every aim guide on the sea this moment: the foes' warnings and our own. */
export const gunneryGuides = (battle: LiveBattle): AimGuide[] => {
  if (battle.end) return []
  const ships = foeShips(battle)
  const ourTarget = (side: Broadside) => targetOf(battle, side)
  return [
    ...firingFoes(battle).flatMap((index) =>
      aimGuides(
        ships[index] ?? battle.them,
        markOf(battle, index),
        index === 0 ? battle.theirShot : 'round',
        false,
        index === 0 ? battle.theirProwess?.spread : 1,
      ),
    ),
    ...(gunsManned(battle.grapple) ? aimGuides(battle.us, ourTarget, battle.shot, true, battle.prowess.spread) : []),
  ]
}

/** Foe ships whose guns are worked: not the one lashed alongside, whose crew fights on deck. */
const firingFoes = (battle: LiveBattle): number[] =>
  foesAfloat(battle).filter((index) => battle.grapple?.with !== index)

/** Drawn on the water under the ships: the arcs the guns cover and the fans where shot would fall. */
export const drawGunneryUnder = (
  ctx: CanvasRenderingContext2D,
  battle: LiveBattle,
  guides: readonly AimGuide[],
  px: number,
): void => {
  if (battle.fort && !battle.end) drawFortReach(ctx, battle.fort, px)
  const ships = foeShips(battle)
  // The lead's gunners load what the battle says; her escorts are drawn with round shot's reach.
  for (const index of firingFoes(battle))
    drawArcs(ctx, ships[index] ?? battle.them, markOf(battle, index), false, reachOf(index === 0 ? battle.theirShot : 'round'))
  if (gunsManned(battle.grapple))
    drawArcs(ctx, battle.us, (side: Broadside) => targetOf(battle, side), true, reachOf(battle.shot))
  for (const guide of guides) drawAimFan(ctx, guide, px)
}

/** The ring of water the fort's guns cover: a foe drawn inside it is under fire. */
const drawFortReach = (ctx: CanvasRenderingContext2D, { x, y }: Fort, px: number): void => {
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, FORT_RANGE, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(${GILT}, 0.07)`
  ctx.fill()
  ctx.setLineDash([10 * px, 8 * px])
  ctx.lineWidth = 1.6 * px
  ctx.strokeStyle = `rgba(${GILT}, 0.7)`
  ctx.stroke()
  ctx.restore()
}

/** The fort from above: its rock, the round wall with guns, the tower. */
const drawFort = (ctx: CanvasRenderingContext2D, { x, y }: Fort): void => {
  const disc = (radius: number, fill: string, stroke: string) => {
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.lineWidth = 1.6
    ctx.strokeStyle = stroke
    ctx.stroke()
  }
  ctx.save()
  ctx.translate(x, y)
  disc(FORT_RADIUS, '#6b675b', FOAM)
  for (let i = 0; i < 10; i++) {
    ctx.save()
    ctx.rotate((i / 10) * Math.PI * 2)
    ctx.fillStyle = IRON
    ctx.fillRect(FORT_RADIUS * 0.55, -1.4, FORT_RADIUS * 0.3, 2.8)
    ctx.restore()
  }
  disc(FORT_RADIUS * 0.68, '#a89d86', '#4a4234')
  disc(FORT_RADIUS * 0.5, '#8d8370', '#4a4234')
  disc(FORT_RADIUS * 0.22, '#8a4a34', '#4a4234')
  ctx.restore()
}

/** Drawn over the ships: the lines the guns are trained on. */
export const drawGunneryOver = (
  ctx: CanvasRenderingContext2D,
  guides: readonly AimGuide[],
  px: number,
): void => {
  for (const guide of guides) drawAimLine(ctx, guide, px)
}

/** Little crests drifting downwind over the patch of sea in view. */
const drawWaves = (
  ctx: CanvasRenderingContext2D,
  battle: LiveBattle,
  camera: Camera,
  width: number,
  height: number,
): void => {
  const spacing = 70
  const reach = Math.hypot(width, height) / camera.scale / 2 + spacing
  const drift = battle.time * 9
  const dx = Math.cos(battle.wind) * drift
  const dy = Math.sin(battle.wind) * drift
  const x0 = Math.floor((camera.x - reach - dx) / spacing) * spacing
  const y0 = Math.floor((camera.y - reach - dy) / spacing) * spacing
  ctx.strokeStyle = FOAM
  ctx.lineWidth = 1.6 / Math.max(0.6, camera.scale)
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let gx = x0; gx < camera.x + reach - dx; gx += spacing) {
    for (let gy = y0; gy < camera.y + reach - dy; gy += spacing) {
      // A cheap hash so the crests do not stand in rows.
      const h = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453
      const jitter = h - Math.floor(h)
      const x = gx + dx + jitter * 40
      const y = gy + dy + (1 - jitter) * 40
      const across = battle.wind + Math.PI / 2
      const half = 7 + jitter * 6
      ctx.moveTo(x - Math.cos(across) * half, y - Math.sin(across) * half)
      ctx.quadraticCurveTo(
        x + Math.cos(battle.wind) * 4,
        y + Math.sin(battle.wind) * 4,
        x + Math.cos(across) * half,
        y + Math.sin(across) * half,
      )
    }
  }
  ctx.stroke()
  // Deeper water patches give the sea a little body.
  ctx.fillStyle = SEA_DEEP
  ctx.globalAlpha = 0.09
  ctx.beginPath()
  for (let gx = x0; gx < camera.x + reach; gx += spacing * 3) {
    for (let gy = y0; gy < camera.y + reach; gy += spacing * 3) {
      const h = Math.sin(gx * 3.17 + gy * 9.41) * 9137.13
      const r = 30 + (h - Math.floor(h)) * 50
      ctx.moveTo(gx + r, gy)
      ctx.ellipse(gx, gy, r, r * 0.55, battle.wind, 0, Math.PI * 2)
    }
  }
  ctx.fill()
  ctx.globalAlpha = 1
}

/** The foam she leaves astern, longer the faster she goes. */
const drawWake = (ctx: CanvasRenderingContext2D, ship: Vessel): void => {
  const length = ship.length * 0.3 + ship.speed * 1.3
  const back = ship.heading + Math.PI
  const sternX = ship.x + Math.cos(back) * ship.length * 0.45
  const sternY = ship.y + Math.sin(back) * ship.length * 0.45
  ctx.strokeStyle = `rgba(246, 239, 220, ${Math.min(0.55, 0.12 + ship.speed / 90)})`
  ctx.lineWidth = 2
  ctx.beginPath()
  for (const side of [-1, 1]) {
    const spread = back + side * 0.22
    ctx.moveTo(sternX, sternY)
    ctx.lineTo(sternX + Math.cos(spread) * length, sternY + Math.sin(spread) * length)
  }
  ctx.stroke()
}

/** The two arcs the guns cover; ours light up gilt when loaded with the foe inside. */
const drawArcs = (
  ctx: CanvasRenderingContext2D,
  ship: Vessel,
  target: Vessel | ((side: Broadside) => Vessel),
  isOurs: boolean,
  reach: number,
): void => {
  const full = reloadTime(ship)
  for (const side of BROADSIDES) {
    if (gunsOn(ship.cannons, side) === 0) continue
    const beam = beamOf(ship, side)
    const from = beam - BROADSIDE_ARC * DEG
    const to = beam + BROADSIDE_ARC * DEG
    const loaded = ship.reload[side] === 0
    ctx.beginPath()
    ctx.moveTo(ship.x, ship.y)
    ctx.arc(ship.x, ship.y, reach, from, to)
    ctx.closePath()
    if (isOurs) {
      const aimed = loaded && inArc(ship, side, targetFor(target, side), reach)
      ctx.fillStyle = aimed
        ? 'rgba(214, 170, 72, 0.34)'
        : loaded
          ? 'rgba(246, 236, 210, 0.16)'
          : 'rgba(40, 30, 20, 0.08)'
      ctx.fill()
      ctx.strokeStyle = aimed ? 'rgba(232, 196, 110, 0.9)' : 'rgba(246, 236, 210, 0.35)'
      ctx.lineWidth = aimed ? 2.5 : 1.2
      ctx.stroke()
      if (!loaded) {
        // The reload creeps round the rim.
        const share = 1 - ship.reload[side] / full
        ctx.beginPath()
        ctx.arc(ship.x, ship.y, reach, from, from + (to - from) * share)
        ctx.strokeStyle = 'rgba(246, 236, 210, 0.7)'
        ctx.lineWidth = 4
        ctx.stroke()
      }
    } else {
      ctx.fillStyle = loaded ? 'rgba(138, 58, 30, 0.08)' : 'rgba(138, 58, 30, 0.03)'
      ctx.fill()
      ctx.setLineDash([8, 8])
      ctx.strokeStyle = 'rgba(138, 58, 30, 0.35)'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.setLineDash([])
    }
  }
}

export type AimGuide = {
  /** The middle of the side the guns fire from. */
  ox: number
  oy: number
  angle: number
  lead?: { x: number; y: number } | undefined
  reach: number
  spread: number
  ink: string
  /** The target sits in the arc: the whole fan shows, not just the line. */
  aimed: boolean
}

/**
 * Where each loaded broadside would send its shot if it went off now. Ours in
 * gilt for every loaded side; the foe's in brick only when we sit in her arc,
 * as a warning of where her next broadside will land.
 */
const targetFor = (target: Vessel | ((side: Broadside) => Vessel), side: Broadside): Vessel =>
  typeof target === 'function' ? target(side) : target

const aimGuides = (
  ship: Vessel,
  targets: Vessel | ((side: Broadside) => Vessel),
  shot: ShotKind,
  isOurs: boolean,
  /** How far these gunners' balls stray against the usual. */
  stray = 1,
): AimGuide[] => {
  const reach = reachOf(shot)
  const spread = spreadOf(shot) * stray * DEG
  return BROADSIDES.flatMap((side) => {
    if (gunsOn(ship.cannons, side) === 0 || ship.reload[side] > 0) return []
    const target = targetFor(targets, side)
    const aimed = inArc(ship, side, target, reach)
    if (!isOurs && !aimed) return []
    const { angle, lead } = aimOf(ship, side, target, shot)
    const beam = beamOf(ship, side)
    return [
      {
        ox: ship.x + Math.cos(beam) * ship.beam * 0.5,
        oy: ship.y + Math.sin(beam) * ship.beam * 0.5,
        angle,
        lead,
        reach,
        spread,
        ink: isOurs ? (aimed ? GILT : PALE) : BRICK,
        aimed,
      },
    ]
  })
}

/** Under the ships: a fan as wide as the balls stray, and the band where they fall short or long. */
const drawAimFan = (ctx: CanvasRenderingContext2D, guide: AimGuide, px: number): void => {
  if (!guide.aimed) return
  const { ox, oy, angle, spread, reach, ink } = guide
  const near = reach * (1 - RANGE_SPREAD)
  const far = reach * (1 + RANGE_SPREAD)
  ctx.beginPath()
  ctx.moveTo(ox, oy)
  ctx.arc(ox, oy, far, angle - spread, angle + spread)
  ctx.closePath()
  ctx.fillStyle = `rgba(${ink}, 0.12)`
  ctx.fill()
  ctx.beginPath()
  ctx.arc(ox, oy, far, angle - spread, angle + spread)
  ctx.arc(ox, oy, near, angle + spread, angle - spread, true)
  ctx.closePath()
  ctx.fillStyle = `rgba(${ink}, 0.28)`
  ctx.fill()
  ctx.strokeStyle = `rgba(${ink}, 0.6)`
  ctx.lineWidth = px
  ctx.stroke()
}

/** Over the ships: the line the guns are trained on and, aimed, a ring where the gunners lead the target. */
const drawAimLine = (ctx: CanvasRenderingContext2D, guide: AimGuide, px: number): void => {
  const { ox, oy, angle, reach, ink, aimed, lead } = guide
  ctx.setLineDash([6 * px, 5 * px])
  ctx.beginPath()
  ctx.moveTo(ox, oy)
  ctx.lineTo(ox + Math.cos(angle) * reach, oy + Math.sin(angle) * reach)
  ctx.strokeStyle = `rgba(${ink}, ${aimed ? 0.9 : 0.5})`
  ctx.lineWidth = (aimed ? 1.8 : 1.2) * px
  ctx.stroke()
  ctx.setLineDash([])
  if (lead) drawTargetRing(ctx, lead.x, lead.y, ink, px)
}

/** A ring with ticks, like a sighting mark on a chart. */
const drawTargetRing = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ink: string,
  px: number,
): void => {
  const r = 9 * px
  ctx.strokeStyle = `rgba(${ink}, 0.95)`
  ctx.lineWidth = 1.8 * px
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    ctx.moveTo(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45)
    ctx.lineTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5)
  }
  ctx.stroke()
}

/** The hull outline, bow to the east, centred on her middle. */
const hullPath = (ctx: CanvasRenderingContext2D, length: number, beam: number): void => {
  const l = length / 2
  const b = beam / 2
  ctx.beginPath()
  ctx.moveTo(l, 0)
  ctx.quadraticCurveTo(l * 0.45, -b * 1.05, -l * 0.2, -b)
  ctx.lineTo(-l * 0.92, -b * 0.82)
  ctx.quadraticCurveTo(-l * 1.02, 0, -l * 0.92, b * 0.82)
  ctx.lineTo(-l * 0.2, b)
  ctx.quadraticCurveTo(l * 0.45, b * 1.05, l, 0)
  ctx.closePath()
}

/** A ship seen from aloft: hull, deck, gun ports, sails trimmed to the wind, pennant downwind. */
const drawShip = (
  ctx: CanvasRenderingContext2D,
  ship: Vessel,
  look: ShipLook,
  wind: number,
  time: number,
  scale = 1,
): void => {
  const { length, beam } = ship
  ctx.save()
  ctx.translate(ship.x, ship.y)
  ctx.rotate(ship.heading)
  ctx.scale(scale, scale)

  // Shadow on the water.
  ctx.save()
  ctx.translate(2.5, 3.5)
  hullPath(ctx, length, beam)
  ctx.fillStyle = 'rgba(20, 24, 22, 0.28)'
  ctx.fill()
  ctx.restore()

  hullPath(ctx, length, beam)
  ctx.fillStyle = look.hull
  ctx.fill()
  ctx.lineWidth = 1.4
  ctx.strokeStyle = look.hullDark
  ctx.stroke()

  // The deck planking inside the bulwarks.
  ctx.save()
  ctx.scale(0.82, 0.72)
  hullPath(ctx, length, beam)
  ctx.fillStyle = '#b08d5c'
  ctx.fill()
  ctx.restore()
  if (look.trim) {
    hullPath(ctx, length * 0.97, beam * 0.94)
    ctx.strokeStyle = look.trim
    ctx.lineWidth = 0.8
    ctx.stroke()
  }

  // Gun ports along each side.
  ctx.fillStyle = look.hullDark
  for (const side of BROADSIDES) {
    const guns = Math.min(8, gunsOn(ship.cannons, side))
    const y = (side === 'port' ? -1 : 1) * (beam / 2 - 1.2)
    for (let i = 0; i < guns; i++) {
      const x = guns > 1 ? (i / (guns - 1) - 0.5) * length * 0.55 : 0
      ctx.fillRect(x - 1.2, y - 1, 2.4, 2)
    }
  }

  // Masts and sails: the yards swing round to catch the wind.
  const build = BUILDS[ship.type]
  const windHere = turnBetween(ship.heading, wind)
  const trim = Math.max(-0.75, Math.min(0.75, windHere))
  const bellied = [0.6, 3.5, 6.5][ship.sails] ?? 6.5
  for (const mast of build.masts) {
    const x = (mast.x / build.half) * (length / 2) * 0.85
    const span =
      beam * (1.1 + mast.height / 22) * (ship.sails === 0 ? 0.8 : 1) * (0.55 + 0.45 * ship.rigging)
    ctx.save()
    ctx.translate(x, 0)
    ctx.rotate(trim)
    ctx.beginPath()
    ctx.moveTo(0, -span / 2)
    ctx.quadraticCurveTo(bellied * 2, 0, 0, span / 2)
    ctx.quadraticCurveTo(-1.5, 0, 0, -span / 2)
    ctx.closePath()
    ctx.fillStyle = look.sail
    const sailAlpha = ctx.globalAlpha
    ctx.globalAlpha *= 0.45 + 0.55 * ship.rigging
    ctx.fill()
    ctx.strokeStyle = 'rgba(50, 32, 16, 0.7)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.globalAlpha = sailAlpha
    drawTears(ctx, ship, mast.x, span, bellied, windHere - trim, time)
    // The yard the sail hangs from.
    ctx.beginPath()
    ctx.moveTo(-0.5, -span / 2 - 1.5)
    ctx.lineTo(-0.5, span / 2 + 1.5)
    ctx.strokeStyle = look.hullDark
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    ctx.arc(x, 0, 1.4, 0, Math.PI * 2)
    ctx.fillStyle = look.hullDark
    ctx.fill()
  }

  // The pennant streams downwind from the main mast.
  const main = build.masts.reduce((tallest, mast) =>
    mast.height > tallest.height ? mast : tallest,
  )
  const mx = (main.x / build.half) * (length / 2) * 0.85
  ctx.beginPath()
  ctx.moveTo(mx, 0)
  ctx.lineTo(mx + Math.cos(windHere) * 10 - Math.sin(windHere) * 1.5, Math.sin(windHere) * 10)
  ctx.lineTo(mx + Math.cos(windHere) * 9, Math.sin(windHere) * 9 + 2)
  ctx.closePath()
  ctx.fillStyle = look.pennant
  ctx.fill()

  // Damage shows as dark scorch marks once the hull is hurt.
  const hurt = 1 - ship.hull / ship.maxHull
  if (hurt > 0.15) {
    ctx.fillStyle = `rgba(30, 20, 12, ${Math.min(0.6, hurt * 0.7)})`
    for (let i = 0; i < Math.round(hurt * 6); i++) {
      const h = Math.sin(i * 91.7 + ship.maxHull) * 1000
      const j = h - Math.floor(h)
      ctx.beginPath()
      ctx.arc((j - 0.5) * length * 0.7, (((i % 2) * 2 - 1) * beam) / 4, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

/**
 * Chain shot leaves its mark on the canvas: holes the sea shows through, and
 * once the rigging is badly torn, loose strips streaming and flapping downwind.
 * Drawn in the sail's own frame, the yard along y.
 */
const drawTears = (
  ctx: CanvasRenderingContext2D,
  ship: Vessel,
  seed: number,
  span: number,
  bellied: number,
  windAcross: number,
  time: number,
): void => {
  const torn = 1 - ship.rigging
  if (torn < 0.05) return
  const holes = Math.min(4, Math.ceil(torn * 6))
  for (let i = 0; i < holes; i++) {
    const h = Math.sin((i + 1) * 47.3 + seed * 13.1 + ship.maxHull) * 9137.1
    const j = h - Math.floor(h)
    const y = (j - 0.5) * span * 0.7
    const x = bellied * (0.4 + 0.5 * (1 - Math.abs(y) / (span / 2)))
    const r = 1.2 + j * 1.6 + torn * 1.5
    ctx.beginPath()
    for (let k = 0; k < 7; k++) {
      // A ragged edge: the radius jumps from point to point.
      const a = (k / 7) * Math.PI * 2
      const rr = r * (0.6 + 0.4 * Math.abs(Math.sin(k * 2.3 + i)))
      const px = x + Math.cos(a) * rr * 0.7
      const py = y + Math.sin(a) * rr
      if (k === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fillStyle = SEA
    ctx.fill()
    ctx.strokeStyle = 'rgba(50, 32, 16, 0.75)'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  if (torn < 0.3) return
  // Loose strips fly from the leeches and snap in the wind.
  const strips = torn > 0.6 ? 2 : 1
  for (let i = 0; i < strips; i++) {
    const end = i === 0 ? 1 : -1
    const y0 = (end * span) / 2 - end * 1.5
    const len = 6 + torn * 10
    const dx = Math.cos(windAcross)
    const dy = Math.sin(windAcross)
    ctx.beginPath()
    ctx.moveTo(0, y0)
    for (let k = 1; k <= 6; k++) {
      const t = k / 6
      const wave = Math.sin(time * 14 + k * 1.3 + seed + i * 2) * 1.6 * t
      ctx.lineTo(dx * len * t - dy * wave, y0 + dy * len * t + dx * wave)
    }
    ctx.strokeStyle = CANVAS
    ctx.lineWidth = 1.6
    ctx.lineCap = 'round'
    ctx.stroke()
  }
}

/** Grapnel lines between the hulls and the smoke of muskets while the crews fight it out. */
export const drawGrapnels = (ctx: CanvasRenderingContext2D, battle: LiveBattle): void => {
  const { us } = battle
  const them = foeShip(battle, battle.grapple?.with ?? 0)
  ctx.strokeStyle = 'rgba(40, 26, 12, 0.85)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  for (const share of [-0.3, 0, 0.3]) {
    const ax = us.x + Math.cos(us.heading) * us.length * share
    const ay = us.y + Math.sin(us.heading) * us.length * share
    const bx = them.x + Math.cos(them.heading) * them.length * share
    const by = them.y + Math.sin(them.heading) * them.length * share
    ctx.moveTo(ax, ay)
    ctx.quadraticCurveTo((ax + bx) / 2 + 4, (ay + by) / 2 + 4, bx, by)
  }
  ctx.stroke()
  const mx = (us.x + them.x) / 2
  const my = (us.y + them.y) / 2
  for (let i = 0; i < 5; i++) {
    const t = (battle.time * 1.7 + i * 0.37) % 1
    const a = i * 2.1 + battle.time
    ctx.fillStyle = `rgba(232, 226, 210, ${0.55 * (1 - t)})`
    ctx.beginPath()
    ctx.arc(mx + Math.cos(a) * 14, my + Math.sin(a) * 10, 3 + t * 9, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Rings of foam and wreckage spreading where a ship goes down. */
const drawSinking = (ctx: CanvasRenderingContext2D, ship: Vessel, fade: number): void => {
  const t = 1 - fade
  ctx.strokeStyle = `rgba(250, 246, 232, ${0.7 * fade})`
  ctx.lineWidth = 2
  for (const k of [0.6, 1, 1.4]) {
    ctx.beginPath()
    ctx.ellipse(
      ship.x,
      ship.y,
      ship.length * (0.5 + t * k),
      ship.beam * (0.8 + t * k * 2),
      ship.heading,
      0,
      Math.PI * 2,
    )
    ctx.stroke()
  }
  ctx.fillStyle = `rgba(70, 48, 26, ${0.8 * fade})`
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + ship.heading
    const r = ship.length * (0.3 + t * (0.4 + (i % 3) * 0.2))
    ctx.fillRect(ship.x + Math.cos(a) * r - 2, ship.y + Math.sin(a) * r - 1, 5, 2)
  }
}

/**
 * The shot in flight, each kind as it looks: a round ball, two half-balls on
 * a chain spinning end over end, a spray of grape spreading as it flies. A
 * streak behind shows where it comes from and a faint dotted course, with a
 * tick where it will drop, shows where it goes; gilt for ours, brick for theirs.
 */
/** Where each ball in flight will drop: a faint dotted course and a tick. */
export const drawBallCourses = (ctx: CanvasRenderingContext2D, battle: LiveBattle, px: number): void => {
  for (const ball of battle.balls) {
    if (ball.wait > 0) continue
    const speed = Math.hypot(ball.vx, ball.vy) || 1
    const ux = ball.vx / speed
    const uy = ball.vy / speed
    const ink = ball.by === 'us' ? GILT : BRICK

    const lx = ball.x + ux * ball.left
    const ly = ball.y + uy * ball.left
    ctx.setLineDash([1.5 * px, 4 * px])
    ctx.strokeStyle = `rgba(${ink}, 0.45)`
    ctx.lineWidth = px
    ctx.beginPath()
    ctx.moveTo(ball.x, ball.y)
    ctx.lineTo(lx, ly)
    ctx.stroke()
    ctx.setLineDash([])
    const tick = 3 * px
    ctx.beginPath()
    ctx.moveTo(lx - tick, ly - tick)
    ctx.lineTo(lx + tick, ly + tick)
    ctx.moveTo(lx - tick, ly + tick)
    ctx.lineTo(lx + tick, ly - tick)
    ctx.strokeStyle = `rgba(${ink}, 0.7)`
    ctx.lineWidth = 1.2 * px
    ctx.stroke()
  }
}

const drawBalls = (ctx: CanvasRenderingContext2D, battle: LiveBattle, px: number): void => {
  for (const ball of battle.balls) {
    if (ball.wait > 0) continue
    const speed = Math.hypot(ball.vx, ball.vy) || 1
    const ux = ball.vx / speed
    const uy = ball.vy / speed
    const ink = ball.by === 'us' ? GILT : BRICK
    const flown = Math.max(0, ball.range - ball.left)

    // The streak behind.
    const tail = Math.min(flown, 28)
    if (tail > 1) {
      const tx = ball.x - ux * tail
      const ty = ball.y - uy * tail
      const streak = ctx.createLinearGradient(tx, ty, ball.x, ball.y)
      streak.addColorStop(0, `rgba(${ink}, 0)`)
      streak.addColorStop(1, `rgba(${ink}, 0.85)`)
      ctx.strokeStyle = streak
      ctx.lineWidth = ball.shot === 'chain' ? 3.2 * px : 2.4 * px
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(ball.x, ball.y)
      ctx.stroke()
    }

    if (ball.shot === 'chain') drawChainShot(ctx, ball, flown, ink)
    else if (ball.shot === 'grape') drawGrapeShot(ctx, ball, flown)
    else drawRoundShot(ctx, ball.x, ball.y)
  }
}

const drawRoundShot = (ctx: CanvasRenderingContext2D, x: number, y: number): void => {
  ctx.fillStyle = IRON
  ctx.beginPath()
  ctx.arc(x, y, 2.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(246, 236, 210, 0.55)'
  ctx.beginPath()
  ctx.arc(x - 0.7, y - 0.7, 0.6, 0, Math.PI * 2)
  ctx.fill()
}

/** Chain shot: two half-balls joined by a short chain, whirling end over end as it flies. */
const drawChainShot = (
  ctx: CanvasRenderingContext2D,
  ball: Ball,
  flown: number,
  ink: string,
): void => {
  const half = 4.6
  const turn = flown * 0.11 + ball.range
  const cx = Math.cos(turn)
  const cy = Math.sin(turn)
  // The blur of the whirl.
  ctx.strokeStyle = `rgba(${ink}, 0.3)`
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(ball.x, ball.y, half, 0, Math.PI * 2)
  ctx.stroke()
  // The chain, sagging a little between its two ends.
  const ax = ball.x - cx * half
  const ay = ball.y - cy * half
  const bx = ball.x + cx * half
  const by = ball.y + cy * half
  ctx.strokeStyle = '#3a342d'
  ctx.lineWidth = 0.9
  ctx.setLineDash([1.1, 0.7])
  ctx.beginPath()
  ctx.moveTo(ax, ay)
  ctx.quadraticCurveTo(ball.x - cy * 1.6, ball.y + cx * 1.6, bx, by)
  ctx.stroke()
  ctx.setLineDash([])
  // Two half-balls, flat faces turned to each other.
  ctx.fillStyle = IRON
  for (const [x, y, facing] of [
    [ax, ay, turn + Math.PI],
    [bx, by, turn],
  ] as const) {
    ctx.beginPath()
    ctx.arc(x, y, 1.9, facing - Math.PI / 2, facing + Math.PI / 2)
    ctx.closePath()
    ctx.fill()
  }
}

/** Grape: a handful of small balls that spread wider the further they fly. */
const drawGrapeShot = (ctx: CanvasRenderingContext2D, ball: Ball, flown: number): void => {
  const open = 1.2 + (flown / Math.max(1, ball.range)) * 4
  ctx.fillStyle = IRON
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const h = Math.sin(i * 12.9898 + ball.range * 78.233) * 43758.5453
    const j = h - Math.floor(h)
    const a = i * 1.047 + j * 0.8
    const r = open * (0.4 + 0.6 * j)
    const x = ball.x + Math.cos(a) * r
    const y = ball.y + Math.sin(a) * r
    ctx.moveTo(x + 0.9, y)
    ctx.arc(x, y, 0.9, 0, Math.PI * 2)
  }
  ctx.fill()
}

/** Smoke puffs swelling and fading, splashes ringing out, hits flying splinters. */
const drawFlashes = (ctx: CanvasRenderingContext2D, battle: LiveBattle): void => {
  for (const flash of battle.flashes) {
    const age = battle.time - flash.born
    if (age < 0) continue
    if (flash.kind === 'smoke') {
      const t = Math.min(1, age / 1.6)
      ctx.fillStyle = `rgba(232, 226, 210, ${0.75 * (1 - t)})`
      ctx.beginPath()
      ctx.arc(
        flash.x + Math.cos(battle.wind) * age * 10,
        flash.y + Math.sin(battle.wind) * age * 10,
        5 + t * 16,
        0,
        Math.PI * 2,
      )
      ctx.fill()
      if (age < 0.12) {
        ctx.fillStyle = 'rgba(240, 200, 120, 0.9)'
        ctx.beginPath()
        ctx.arc(flash.x, flash.y, 4, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (flash.kind === 'splash') {
      const t = Math.min(1, age / 0.9)
      if (t >= 1) continue
      ctx.strokeStyle = `rgba(250, 246, 232, ${0.8 * (1 - t)})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(flash.x, flash.y, 2 + t * 9, 0, Math.PI * 2)
      ctx.stroke()
    } else if (flash.shot === 'chain') drawCanvasTorn(ctx, flash, age, battle.wind)
    else if (flash.shot === 'grape') drawGrapeSpray(ctx, flash, age)
    else drawSplinters(ctx, flash, age)
  }
}

/** A round ball smashing into the hull: a flash and splinters flying. */
const drawSplinters = (
  ctx: CanvasRenderingContext2D,
  flash: { x: number; y: number; born: number },
  age: number,
): void => {
  const t = Math.min(1, age / 0.7)
  if (t >= 1) return
  ctx.fillStyle = `rgba(214, 140, 60, ${0.9 * (1 - t)})`
  ctx.beginPath()
  ctx.arc(flash.x, flash.y, 3 + t * 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = `rgba(60, 38, 18, ${1 - t})`
  ctx.lineWidth = 1.2
  ctx.beginPath()
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + flash.born * 7
    ctx.moveTo(flash.x + Math.cos(a) * 3, flash.y + Math.sin(a) * 3)
    ctx.lineTo(flash.x + Math.cos(a) * (5 + t * 12), flash.y + Math.sin(a) * (5 + t * 12))
  }
  ctx.stroke()
}

/**
 * Chain shot tearing through the rigging: scraps of canvas whirl away and
 * drift downwind, fluttering as they go, and cut ropes whip back and fade.
 */
const drawCanvasTorn = (
  ctx: CanvasRenderingContext2D,
  flash: { x: number; y: number; born: number },
  age: number,
  wind: number,
): void => {
  const t = Math.min(1, age / 1.4)
  if (t >= 1) return
  const drift = age * 14
  const wx = Math.cos(wind) * drift
  const wy = Math.sin(wind) * drift
  for (let i = 0; i < 7; i++) {
    const h = Math.sin(i * 31.7 + flash.born * 11.3) * 9137.1
    const j = h - Math.floor(h)
    const a = i * 0.9 + j * 1.4 + flash.born
    const out = (6 + j * 10) * Math.sqrt(t)
    const x = flash.x + Math.cos(a) * out + wx
    const y = flash.y + Math.sin(a) * out + wy
    const size = 2.2 + j * 2
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a + age * (4 + j * 6))
    // Fluttering: the scrap turns edge-on and back.
    ctx.scale(1, Math.max(0.15, Math.abs(Math.cos(age * (9 + j * 5) + i))))
    ctx.globalAlpha = 1 - t
    ctx.fillStyle = CANVAS
    ctx.strokeStyle = 'rgba(50, 32, 16, 0.6)'
    ctx.lineWidth = 0.5
    ctx.beginPath()
    ctx.moveTo(-size, -size * 0.6)
    ctx.lineTo(size * 0.8, -size * 0.8)
    ctx.lineTo(size, size * 0.5)
    ctx.lineTo(-size * 0.6, size * 0.7)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  // Cut lines whipping back.
  const r = Math.min(1, age / 0.8)
  if (r < 1) {
    ctx.strokeStyle = `rgba(40, 26, 12, ${0.9 * (1 - r)})`
    ctx.lineWidth = 0.8
    ctx.beginPath()
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + flash.born * 5
      const len = 5 + r * 9
      ctx.moveTo(flash.x, flash.y)
      ctx.quadraticCurveTo(
        flash.x + Math.cos(a + 0.8) * len * 0.6,
        flash.y + Math.sin(a + 0.8) * len * 0.6,
        flash.x + Math.cos(a) * len,
        flash.y + Math.sin(a) * len,
      )
    }
    ctx.stroke()
  }
}

/** Grape sweeping the deck: a spray of pellets and a puff of dust off the planking. */
const drawGrapeSpray = (
  ctx: CanvasRenderingContext2D,
  flash: { x: number; y: number; born: number },
  age: number,
): void => {
  const t = Math.min(1, age / 0.5)
  if (t >= 1) return
  ctx.fillStyle = `rgba(232, 226, 210, ${0.6 * (1 - t)})`
  ctx.beginPath()
  ctx.arc(flash.x, flash.y, 2 + t * 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = `rgba(250, 240, 214, ${1 - t})`
  ctx.lineWidth = 0.8
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + flash.born * 9
    ctx.moveTo(flash.x + Math.cos(a) * (2 + t * 4), flash.y + Math.sin(a) * (2 + t * 4))
    ctx.lineTo(flash.x + Math.cos(a) * (4 + t * 9), flash.y + Math.sin(a) * (4 + t * 9))
  }
  ctx.stroke()
}

/** When the foe is off the screen, a mark at the edge shows where she lies. */
export const drawFoeMarkers = (
  ctx: CanvasRenderingContext2D,
  battle: LiveBattle,
  project: (x: number, y: number) => { x: number; y: number },
  width: number,
  height: number,
): void => {
  for (const index of foesAfloat(battle)) {
    const ship = foeShip(battle, index)
    drawMarkerAt(ctx, project(ship.x, ship.y), width, height, BRICK)
  }
  // The way back under our own guns.
  const { fort } = battle
  if (fort && !battle.end) drawMarkerAt(ctx, project(fort.x, fort.y), width, height, GILT)
}

const drawMarkerAt = (
  ctx: CanvasRenderingContext2D,
  at: { x: number; y: number },
  width: number,
  height: number,
  ink: string,
): void => {
  const margin = 28
  if (at.x > margin && at.x < width - margin && at.y > margin + 60 && at.y < height - margin - 90)
    return
  const cx = width / 2
  const cy = height * 0.55
  const angle = Math.atan2(at.y - cy, at.x - cx)
  const rx = width / 2 - margin
  const ry = Math.min(cy - margin - 60, height - cy - margin - 90)
  const k = Math.min(rx / Math.abs(Math.cos(angle) || 1e-6), ry / Math.abs(Math.sin(angle) || 1e-6))
  const x = cx + Math.cos(angle) * k
  const y = cy + Math.sin(angle) * k
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.moveTo(12, 0)
  ctx.lineTo(-8, -9)
  ctx.lineTo(-4, 0)
  ctx.lineTo(-8, 9)
  ctx.closePath()
  ctx.fillStyle = `rgba(${ink}, 0.9)`
  ctx.strokeStyle = ink === GILT ? IRON : '#f4e9cc'
  ctx.lineWidth = 1.5
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
