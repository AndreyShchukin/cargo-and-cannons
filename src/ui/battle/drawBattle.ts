import { BROADSIDE_ARC } from '../../data/liveBattle.ts'
import {
  BROADSIDES,
  beamOf,
  gunsOn,
  inArc,
  reachOf,
  reloadTime,
  turnBetween,
  type LiveBattle,
  type Vessel,
} from '../../engine/liveBattle.ts'
import { BUILDS } from '../ships/shipBuilds.ts'
import type { ShipLook } from '../ships/shipLooks.ts'

/** Where the camera stands: the sea point under the anchor, the zoom, and the turn (bow always up). */
export type Camera = { x: number; y: number; scale: number; turn: number }

const SEA = '#7f948b'
const SEA_DEEP = '#5f736d'
const FOAM = 'rgba(246, 239, 220, 0.22)'
const DEG = Math.PI / 180

/** The camera this frame: our bow up, the foe in view, eased towards so it never jumps. */
export const followCamera = (
  battle: LiveBattle,
  previous: Camera | undefined,
  width: number,
  height: number,
): Camera => {
  const { us, them } = battle
  const d = Math.hypot(them.x - us.x, them.y - us.y)
  const radius = Math.min(520, Math.max(150, d * 0.55 + 60))
  const scale = Math.min(width, height * 0.82) / (2 * radius)
  const lead = d < radius * 1.8 ? 0.4 : 0
  const target: Camera = {
    x: us.x + (them.x - us.x) * lead,
    y: us.y + (them.y - us.y) * lead,
    scale,
    turn: -(us.heading + Math.PI / 2),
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
  drawWake(ctx, battle.them)
  drawWake(ctx, battle.us)
  drawArcs(ctx, battle.them, battle.us, false, reachOf(battle.theirShot))
  drawArcs(ctx, battle.us, battle.them, true, reachOf(battle.shot))
  const sinking = battle.end === 'sunk'
  if (sinking) drawSinking(ctx, battle.them, fade)
  ctx.globalAlpha = sinking ? fade : 1
  drawShip(ctx, battle.them, looks.theirs, battle.wind, sinking ? 0.7 + 0.3 * fade : 1)
  ctx.globalAlpha = 1
  drawShip(ctx, battle.us, looks.ours, battle.wind)
  if (battle.grapple) drawGrapnels(ctx, battle)
  drawBalls(ctx, battle)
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
  drawFoeMarker(ctx, battle, camera, width, height)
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
  target: Vessel,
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
      const aimed = loaded && inArc(ship, side, target, reach)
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
    ctx.globalAlpha *= 0.45 + 0.55 * ship.rigging
    ctx.fill()
    ctx.strokeStyle = 'rgba(50, 32, 16, 0.7)'
    ctx.lineWidth = 1
    ctx.stroke()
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

/** Grapnel lines between the hulls and the smoke of muskets while the crews fight it out. */
const drawGrapnels = (ctx: CanvasRenderingContext2D, battle: LiveBattle): void => {
  const { us, them } = battle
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

const drawBalls = (ctx: CanvasRenderingContext2D, battle: LiveBattle): void => {
  ctx.fillStyle = '#1d1a17'
  ctx.beginPath()
  for (const ball of battle.balls) {
    if (ball.wait > 0) continue
    ctx.moveTo(ball.x + 2, ball.y)
    ctx.arc(ball.x, ball.y, 2, 0, Math.PI * 2)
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
    } else {
      const t = Math.min(1, age / 0.7)
      if (t >= 1) continue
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
  }
}

/** When the foe is off the screen, a mark at the edge shows where she lies. */
const drawFoeMarker = (
  ctx: CanvasRenderingContext2D,
  battle: LiveBattle,
  camera: Camera,
  width: number,
  height: number,
): void => {
  const at = toScreen(camera, width, height, battle.them.x, battle.them.y)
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
  ctx.fillStyle = 'rgba(138, 58, 30, 0.9)'
  ctx.strokeStyle = '#f4e9cc'
  ctx.lineWidth = 1.5
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
