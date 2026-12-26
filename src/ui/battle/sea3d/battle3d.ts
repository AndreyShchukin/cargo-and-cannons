import {
  Color,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  OrthographicCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  foeShips,
  isAllySeen,
  outAtOf,
  outOf,
  type AllyShip,
  type Ball,
  type Flash,
  type LiveBattle,
  type Vessel,
} from '../../../engine/liveBattle.ts'
import { ALLY_LOOKS, type ShipLook } from '../../ships/shipLooks.ts'
import {
  SINK_SECONDS,
  drawBallCourses,
  drawFoeMarkers,
  drawGunneryOver,
  drawGunneryUnder,
  gunneryGuides,
  type Camera,
} from '../drawBattle.ts'
import type { Square } from '../../../engine/deckBattle.ts'
import type { Role } from '../../../data/deckBattle.ts'
import type { DeckFloat, DeckView } from '../deckView.ts'
import { createDeckCrews, type DeckCrews, type ManMark } from './deckCrews.ts'
import { buildFort, type FortModel } from './fortModel.ts'
import { createPuffs, type Rgb } from './puffs.ts'
import { buildShip, poseShip, type ShipModel } from './shipModel.ts'
import { createWater } from './water.ts'

/**
 * The battle drawn in 3D: the same battle, the same camera that follows our
 * ship bow-up, only seen from aloft at a slant so the ships stand up off the
 * water. Three.js draws the sea, ships, shot and smoke on one canvas; a flat
 * canvas over it carries the gunnery marks and the bars over the ships, laid
 * on the water with the same slant so they sit exactly where the ships are.
 */
export type Battle3D = {
  render: (frame: Frame) => void
  /** The square of the deck board under this point of the canvas (CSS pixels), while the ships are lashed. */
  pickSquare: (x: number, y: number) => Square | undefined
  dispose: () => void
}

export type Frame = {
  battle: LiveBattle
  camera: Camera
  width: number
  height: number
  ratio: number
  looks: { ours: ShipLook; theirs: ShipLook }
  fade: number
  /** What the deck board wants marked on the decks, while the crews fight there. */
  deckView?: DeckView | undefined
}

/** How far the view leans from straight down: enough to see the ships stand up. */
const TILT = (38 * Math.PI) / 180
const SQUASH = Math.cos(TILT)
/** A touch closer in than the flat battle, so the models read. */
const ZOOM = 1.5

const SMOKE: Rgb = [0.91, 0.89, 0.84]
const DARK_SMOKE: Rgb = [0.38, 0.35, 0.32]
const FIRE: Rgb = [1, 0.72, 0.36]
const FOAM: Rgb = [0.96, 0.95, 0.9]
const SPLINTER: Rgb = [0.3, 0.2, 0.11]
const CANVAS_SCRAP: Rgb = [0.94, 0.9, 0.82]
const GILT: Rgb = [0.91, 0.77, 0.43]
const BRICK: Rgb = [0.6, 0.27, 0.15]

/** A cheap repeatable hash of a number into 0..1. */
const hash = (n: number): number => {
  const h = Math.sin(n * 12.9898) * 43758.5453
  return h - Math.floor(h)
}

/** Every ship on the sea in the order of the models: ours, the foe's, then our friends. */
const shipsOf = (battle: LiveBattle): Vessel[] => [
  battle.us,
  ...foeShips(battle),
  ...(battle.allies ?? []).map(({ ship }) => ship),
]

/** The friend whose model stands at this place, if it is one. */
const friendAt = (battle: LiveBattle, index: number): AllyShip | undefined =>
  battle.allies?.[index - 1 - foeShips(battle).length]

/** Starts the 3D view on these canvases; throws when the device has no WebGL. */
export const createBattle3D = (canvas: HTMLCanvasElement, overlay: HTMLCanvasElement): Battle3D => {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(new Color('#5f736d'))
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 8000)
  scene.add(new HemisphereLight('#fff4dc', '#4c6460', 1.6))
  const sun = new DirectionalLight('#fff1d6', 2.2)
  scene.add(sun)
  scene.add(sun.target)

  const water = createWater()
  scene.add(water.mesh)
  const smoke = createPuffs(1400)
  const glow = createPuffs(300, true)
  scene.add(smoke.points)
  scene.add(glow.points)
  const crews = createDeckCrews()
  scene.add(crews.group)

  const ballGeometry = new SphereGeometry(1.7, 8, 6)
  const ballMaterial = new MeshLambertMaterial({ color: '#1d1a17' })
  const BALLS = 400
  const balls = new InstancedMesh(ballGeometry, ballMaterial, BALLS)
  balls.frustumCulled = false
  balls.count = 0
  scene.add(balls)
  const matrix = new Matrix4()

  /** Models by ship: ours first, then the foe's ships in order. Rebuilt if a battle starts afresh. */
  let models: ShipModel[] = []
  let fort: FortModel | undefined
  let builtFor: LiveBattle['foe'] | undefined
  /** Stern positions a ship has passed, for her wake; keyed like the models. */
  let wakes: { x: number; y: number; t: number }[][] = []
  let lastTime = -1
  /** A weak phone that cannot keep up gets fewer pixels: the cap steps down and stays down. */
  let ratioCap = Number.POSITIVE_INFINITY
  let slowFrames = 0
  let lastFrameAt = 0

  const ctx = overlay.getContext('2d')
  const point = new Vector3()

  const build = (battle: LiveBattle, looks: Frame['looks']) => {
    for (const model of models) {
      scene.remove(model.root)
      scene.remove(model.shadow)
      model.dispose()
    }
    const ships = shipsOf(battle)
    const foes = foeShips(battle).length
    models = ships.map((ship, index) => {
      const friend = battle.allies?.[index - 1 - foes]
      return buildShip(ship, index === 0 ? looks.ours : friend ? ALLY_LOOKS[friend.colours] : looks.theirs)
    })
    for (const model of models) {
      scene.add(model.shadow)
      scene.add(model.root)
    }
    if (fort) {
      scene.remove(fort.root)
      fort.dispose()
    }
    fort = battle.fort && buildFort(battle.fort)
    if (fort) scene.add(fort.root)
    wakes = ships.map(() => [])
    builtFor = battle.foe
  }

  /** Where a point on or above the sea lands on the screen, in CSS pixels. */
  const project = (x: number, up: number, y: number, width: number, height: number) => {
    point.set(x, up, y).project(camera)
    return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height }
  }

  const render = ({ battle, camera: view, width, height, ratio, looks, fade, deckView }: Frame) => {
    if (!builtFor || builtFor !== battle.foe || battle.time < lastTime || models.length !== shipsOf(battle).length)
      build(battle, looks)
    lastTime = battle.time
    const scale = view.scale * ZOOM

    // The camera stands back from the anchor point along the screen's downward line, and up.
    const s = Math.sin(view.turn)
    const c = Math.cos(view.turn)
    const downX = s
    const downY = c
    const distance = 3000
    camera.position.set(
      view.x + downX * Math.sin(TILT) * distance,
      Math.cos(TILT) * distance,
      view.y + downY * Math.sin(TILT) * distance,
    )
    camera.up.set(0, 1, 0)
    camera.lookAt(view.x, 0, view.y)
    camera.left = -width / 2 / scale
    camera.right = width / 2 / scale
    camera.top = (height * 0.55) / scale
    camera.bottom = (-height * 0.45) / scale
    camera.updateProjectionMatrix()
    // Light from the upper left of the screen, as on the painted scenes.
    sun.position.set(view.x - downX * 300 - c * 300, 600, view.y - downY * 300 + s * 300)
    sun.target.position.set(view.x, 0, view.y)

    const now = performance.now()
    const interval = now - lastFrameAt
    lastFrameAt = now
    // Frames slower than about 30 a second, many in a row, step the resolution down.
    if (interval > 34 && interval < 500) slowFrames++
    else slowFrames = Math.max(0, slowFrames - 2)
    if (slowFrames > 45) {
      ratioCap = Math.max(1, Math.min(ratioCap, ratio) - 0.4)
      slowFrames = 0
    }
    renderer.setPixelRatio(Math.min(ratio, ratioCap))
    renderer.setSize(width, height, false)
    water.update(view.x, view.y, battle.time, battle.wind)

    // Ships, their shadows and fates.
    const ships = shipsOf(battle)
    ships.forEach((ship, index) => {
      const model = models[index]
      if (!model) return
      const friend = friendAt(battle, index)
      const foe = friend ? -1 : index - 1
      const out = foe >= 0 ? outOf(battle, foe) : undefined
      const sinkingFoe = foe >= 0 && (out === 'sunk' || (foe === 0 && battle.end === 'sunk'))
      let sunk = 0
      if (sinkingFoe) {
        const at = out === 'sunk' ? (outAtOf(battle, foe) ?? battle.time) : battle.time
        const byTime = Math.min(1, (battle.time - at) / SINK_SECONDS)
        sunk = Math.max(byTime, foe === 0 && battle.end === 'sunk' ? 1 - fade : 0)
      }
      const lashed = battle.grapple !== undefined && (index === 0 || battle.grapple.with === foe)
      poseShip(model, ship, battle.wind, battle.time, { sunk, struck: out === 'captured', lashed })
      const isGone = friend !== undefined && !isAllySeen(battle, friend)
      model.root.visible = sunk < 1 && !isGone
      model.shadow.visible = sunk < 0.6 && !isGone
      model.shadow.position.set(ship.x + 3.5, 0, ship.y + 4.5)
      model.shadow.rotation.y = -ship.heading
    })

    smoke.clear()
    glow.clear()
    ships.forEach((ship, index) => {
      // Lashed together the ships lie still: no wake, no bow wave over the decks.
      if (battle.grapple) return
      if (models[index]?.root.visible) trailWake(ship, wakes[index], battle.time)
      if (models[index]?.root.visible) bowWave(ship, battle.time)
    })
    if (!battle.grapple) for (const wake of wakes) drawWake(wake, battle.time)
    for (const flash of battle.flashes) drawFlash(flash, battle)
    placeBalls(battle)
    crews.update({
      battle,
      view: deckView,
      decks: models.map((model) => model.deck),
      plans: models.map((model) => model.plan),
      smoke,
      glow,
      project: (x, up, y) => project(x, up, y, width, height),
    })
    const pixels = scale * renderer.getPixelRatio()
    smoke.commit(pixels)
    glow.commit(pixels)

    renderer.render(scene, camera)
    drawOverlay(battle, view, scale, width, height, ratio, deckView)
  }

  /** Every so often the ship leaves a patch of foam astern; it spreads and fades. */
  const trailWake = (ship: Vessel, wake: { x: number; y: number; t: number }[] | undefined, time: number) => {
    if (!wake) return
    const last = wake[wake.length - 1]
    if (last && time - last.t < 0.08) return
    if (ship.speed < 2) return
    const back = ship.heading + Math.PI
    wake.push({
      x: ship.x + Math.cos(back) * ship.length * 0.45,
      y: ship.y + Math.sin(back) * ship.length * 0.45,
      t: time,
    })
    while (wake.length > 0 && time - (wake[0]?.t ?? time) > 3) wake.shift()
  }

  /** White water thrown off the bow and along the sides, more the faster she goes. */
  const bowWave = (ship: Vessel, time: number) => {
    const moving = Math.min(1, ship.speed / 30)
    if (moving < 0.05) return
    const c = Math.cos(ship.heading)
    const s = Math.sin(ship.heading)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const t = i / 5
        const along = ship.length * (0.5 - t * 0.8)
        const out = ship.beam * (0.2 + 0.4 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5)) + 1.5 + t * 3
        const flicker = 0.8 + 0.2 * Math.sin(time * 7 + i * 1.7 + side)
        smoke.push(
          ship.x + c * along - s * out * side,
          0.4,
          ship.y + s * along + c * out * side,
          4 + t * 6 + moving * 3,
          FOAM,
          (0.5 - t * 0.25) * moving * flicker,
        )
      }
    }
  }

  const drawWake = (wake: readonly { x: number; y: number; t: number }[], time: number) => {
    for (const [i, spot] of wake.entries()) {
      const age = time - spot.t
      const t = Math.min(1, age / 3)
      const wobble = (hash(i + spot.t) - 0.5) * 4
      smoke.push(spot.x + wobble, 0.3, spot.y - wobble, 8 + t * 18, FOAM, 0.3 * (1 - t) * (1 - t))
    }
  }

  /** Smoke from the guns, spray from misses, fire and splinters from hits. */
  const drawFlash = (flash: Flash, battle: LiveBattle) => {
    const age = battle.time - flash.born
    if (age < 0) return
    const wx = Math.cos(battle.wind)
    const wy = Math.sin(battle.wind)
    if (flash.kind === 'smoke') {
      if (age > 2.4) return
      const t = age / 2.4
      for (let i = 0; i < 4; i++) {
        const j = hash(flash.born * 7 + i + flash.x)
        const drift = age * (8 + j * 6)
        smoke.push(
          flash.x + wx * drift + (j - 0.5) * 8,
          4 + age * (3 + i) + j * 2,
          flash.y + wy * drift + (hash(j * 9) - 0.5) * 8,
          7 + t * (18 + i * 4),
          SMOKE,
          0.85 * (1 - t) * (1 - t * 0.3),
        )
      }
      if (age < 0.14) glow.push(flash.x, 4, flash.y, 12 - age * 40, FIRE, 1 - age / 0.14)
    } else if (flash.kind === 'splash') {
      if (age > 1) return
      const t = age
      // A column of spray thrown up and falling back, and a ring spreading on the water.
      for (let i = 0; i < 5; i++) {
        const j = hash(flash.born * 3 + i)
        const rise = 4 * t * (1 - t) * (10 + j * 8)
        smoke.push(flash.x + (j - 0.5) * 3, rise, flash.y + (hash(j) - 0.5) * 3, 3 + t * 5, FOAM, 0.9 * (1 - t))
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const r = 2 + t * 10
        smoke.push(flash.x + Math.cos(a) * r, 0.3, flash.y + Math.sin(a) * r, 2.5, FOAM, 0.7 * (1 - t))
      }
    } else if (flash.shot === 'chain') {
      // Scraps of canvas whirled off and drifting downwind.
      if (age > 1.4) return
      const t = age / 1.4
      for (let i = 0; i < 7; i++) {
        const j = hash(flash.born * 11 + i)
        const a = i * 0.9 + j * 1.4
        const out = (6 + j * 10) * Math.sqrt(t)
        smoke.push(
          flash.x + Math.cos(a) * out + wx * age * 14,
          14 + j * 8 - t * 10,
          flash.y + Math.sin(a) * out + wy * age * 14,
          2.5 + Math.abs(Math.cos(age * 9 + i)) * 2,
          CANVAS_SCRAP,
          1 - t,
        )
      }
    } else if (flash.shot === 'grape') {
      if (age > 0.5) return
      const t = age / 0.5
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785 + flash.born * 9
        const r = 2 + t * 8
        smoke.push(flash.x + Math.cos(a) * r, 5, flash.y + Math.sin(a) * r, 1.6, CANVAS_SCRAP, 1 - t)
      }
      smoke.push(flash.x, 5, flash.y, 4 + t * 6, SMOKE, 0.6 * (1 - t))
    } else {
      // Round shot into the hull: a burst of fire, splinters thrown up, then dark smoke.
      if (age > 2) return
      if (age < 0.3) glow.push(flash.x, 5, flash.y, 10 + age * 30, FIRE, 1 - age / 0.3)
      if (age < 0.8) {
        const t = age / 0.8
        for (let i = 0; i < 6; i++) {
          const j = hash(flash.born * 5 + i)
          const a = i * 1.05 + j
          const r = t * (8 + j * 8)
          smoke.push(flash.x + Math.cos(a) * r, 5 + 20 * t * (1 - t) * (1 + j), flash.y + Math.sin(a) * r, 1.8, SPLINTER, 1 - t)
        }
      }
      const t = age / 2
      smoke.push(flash.x + wx * age * 8, 6 + age * 6, flash.y + wy * age * 8, 6 + t * 14, DARK_SMOKE, 0.6 * (1 - t))
    }
  }

  /** The shot in flight, rising and falling on its way, with a short glowing streak behind. */
  const placeBalls = (battle: LiveBattle) => {
    let n = 0
    const put = (x: number, up: number, y: number, size: number) => {
      if (n >= BALLS) return
      matrix.makeScale(size, size, size).setPosition(x, up, y)
      balls.setMatrixAt(n++, matrix)
    }
    for (const ball of battle.balls) {
      if (ball.wait > 0) continue
      const flown = Math.max(0, ball.range - ball.left)
      const f = ball.range > 0 ? Math.min(1, flown / ball.range) : 1
      const up = ballHeight(ball, f)
      const speed = Math.hypot(ball.vx, ball.vy) || 1
      const ux = ball.vx / speed
      const uy = ball.vy / speed
      const ink = ball.by === 'us' ? GILT : BRICK
      for (let i = 1; i <= 3; i++) {
        const back = i * 5
        smoke.push(ball.x - ux * back, ballHeight(ball, Math.max(0, f - back / Math.max(1, ball.range))), ball.y - uy * back, 2.6 - i * 0.5, ink, 0.55 - i * 0.15)
      }
      if (ball.shot === 'chain') {
        const turn = flown * 0.11 + ball.range
        const cx = Math.cos(turn) * 4
        const cy = Math.sin(turn) * 4
        put(ball.x + cx, up, ball.y + cy, 0.8)
        put(ball.x - cx, up, ball.y - cy, 0.8)
      } else if (ball.shot === 'grape') {
        const open = 1.2 + f * 4
        for (let i = 0; i < 5; i++) {
          const j = hash(i + ball.range * 7)
          const a = i * 1.25 + j
          put(ball.x + Math.cos(a) * open * (0.4 + 0.6 * j), up, ball.y + Math.sin(a) * open * (0.4 + 0.6 * j), 0.45)
        }
      } else put(ball.x, up, ball.y, 1)
    }
    balls.count = n
    balls.instanceMatrix.needsUpdate = true
  }

  /**
   * The flat marks: gun arcs, aim fans and lines, where balls will fall, the
   * grapnels, laid on the water with the camera's slant; then, upright on the
   * screen, the bars over each ship and the marks for foes out of sight.
   */
  const drawOverlay = (
    battle: LiveBattle,
    view: Camera,
    scale: number,
    width: number,
    height: number,
    ratio: number,
    deckView: DeckView | undefined,
  ) => {
    if (!ctx) return
    const w = Math.round(width * ratio)
    const h = Math.round(height * ratio)
    if (overlay.width !== w) overlay.width = w
    if (overlay.height !== h) overlay.height = h
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.save()
    ctx.translate(width / 2, height * 0.55)
    ctx.scale(1, SQUASH)
    ctx.rotate(view.turn)
    ctx.scale(scale, scale)
    ctx.translate(-view.x, -view.y)
    const px = 1 / scale
    const guides = gunneryGuides(battle)
    drawGunneryUnder(ctx, battle, guides, px)
    drawGunneryOver(ctx, guides, px)
    drawBallCourses(ctx, battle, px)
    ctx.restore()

    // Lashed together, the decks carry the board: its squares, the marks for this turn, each man's health.
    if (battle.grapple) {
      drawDeckMarks(ctx, crews, deckView)
      return
    }
    const ships = shipsOf(battle)
    ships.forEach((ship, index) => {
      const model = models[index]
      if (!model || !model.root.visible) return
      const friend = friendAt(battle, index)
      if (friend && friend.leftAt !== undefined) return
      const out = index > 0 && !friend ? outOf(battle, index - 1) : undefined
      if (out === 'sunk' || out === 'fled') return
      const at = project(ship.x, model.top + 6, ship.y, width, height)
      drawBars(ctx, at.x, at.y, ship, index === 0 || friend !== undefined)
    })
    drawFoeMarkers(ctx, battle, (x, y) => project(x, 0, y, width, height), width, height)
  }

  const dispose = () => {
    for (const model of models) model.dispose()
    fort?.dispose()
    water.dispose()
    smoke.dispose()
    glow.dispose()
    ballGeometry.dispose()
    ballMaterial.dispose()
    balls.dispose()
    crews.dispose()
    renderer.dispose()
  }

  return { render, pickSquare: crews.pickSquare, dispose }
}

/** How high a ball flies at this share of her flight: from the gun deck, a low arc down to the sea. */
const ballHeight = (ball: Ball, f: number): number => 5 * (1 - f) + 4 * (3 + ball.range * 0.03) * f * (1 - f)

const BAR_WIDTH = 46

/** Hull and crew over a ship: gilt and olive for ours, brick for the foe. */
const drawBars = (ctx: CanvasRenderingContext2D, x: number, y: number, ship: Vessel, ours: boolean) => {
  const hull = Math.max(0, Math.min(1, ship.hull / ship.maxHull))
  const crew = ship.mustered > 0 ? Math.max(0, Math.min(1, ship.sailors / ship.mustered)) : 0
  const left = x - BAR_WIDTH / 2
  ctx.fillStyle = 'rgba(29, 26, 23, 0.72)'
  ctx.beginPath()
  ctx.roundRect(left - 2, y - 2, BAR_WIDTH + 4, 12, 3)
  ctx.fill()
  ctx.fillStyle = ours ? '#c99a3b' : '#a5442a'
  ctx.fillRect(left, y, BAR_WIDTH * hull, 5)
  ctx.fillStyle = ours ? '#8a9a5b' : '#c98a5b'
  ctx.fillRect(left, y + 6, BAR_WIDTH * crew, 2.5)
  ctx.strokeStyle = 'rgba(244, 233, 204, 0.55)'
  ctx.lineWidth = 0.8
  ctx.strokeRect(left - 0.5, y - 0.5, BAR_WIDTH + 1, 6)
}

/** A letter by the health bar for men who are more than plain sailors: boarder, musketeer, gunner. */
const ROLE_BADGE: Record<Role, string | undefined> = { sailor: undefined, boarder: 'А', musketeer: 'М', gunner: 'К' }

/**
 * A man's nerve over his bar: a white flag for a man running, a pale arrow
 * down for one shaken, a gold arrow up for one made bold.
 */
const drawHeart = (ctx: CanvasRenderingContext2D, x: number, y: number, heart: NonNullable<ManMark['heart']>) => {
  ctx.save()
  ctx.lineWidth = 1.2
  ctx.strokeStyle = '#1d1a17'
  if (heart === 'running') {
    ctx.fillStyle = '#5a4630'
    ctx.fillRect(x - 0.8, y - 12, 1.6, 13)
    ctx.beginPath()
    ctx.moveTo(x + 0.8, y - 12)
    ctx.lineTo(x + 9, y - 10)
    ctx.lineTo(x + 0.8, y - 6)
    ctx.closePath()
    ctx.fillStyle = '#f7f3e8'
    ctx.fill()
    ctx.stroke()
  } else {
    const up = heart === 'bold'
    ctx.beginPath()
    ctx.moveTo(x - 4.5, up ? y - 3 : y - 9)
    ctx.lineTo(x + 4.5, up ? y - 3 : y - 9)
    ctx.lineTo(x, up ? y - 10 : y - 2)
    ctx.closePath()
    ctx.fillStyle = up ? '#f2c94c' : '#b9b2a4'
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}

/** Seconds of one pulse of the ring and bob of the arrow over the man whose turn it is. */
const ACTIVE_BEAT = 1.1

/** The man whose turn it is: a gold arrow bobbing over his head. */
/** How many men the band still has, on a dark tag over its health bar, in its side's colour. */
const drawMenCount = (ctx: CanvasRenderingContext2D, man: ManMark) => {
  const text = String(man.men)
  ctx.font = 'bold 10px sans-serif'
  const width = Math.max(14, ctx.measureText(text).width + 6)
  const top = man.sy - 14
  ctx.beginPath()
  ctx.roundRect(man.sx - width / 2, top, width, 12, 3)
  ctx.fillStyle = 'rgba(29, 26, 23, 0.85)'
  ctx.fill()
  ctx.lineWidth = 1
  ctx.strokeStyle = man.side === 'us' ? '#8b9aa3' : '#c07a5f'
  ctx.stroke()
  ctx.fillStyle = '#f4e9cc'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, man.sx, top + 6.5)
  // Gold chevrons to the tag's right: one for a seasoned band, two for veterans.
  const stripes = man.rank === 'veteran' ? 2 : man.rank === 'seasoned' ? 1 : 0
  ctx.strokeStyle = '#f2c94c'
  ctx.lineWidth = 2.5
  for (let i = 0; i < stripes; i++) {
    const x = man.sx + width / 2 + 3
    const y = top + 3 + i * 4
    ctx.beginPath()
    ctx.moveTo(x, y + 3.5)
    ctx.lineTo(x + 4, y)
    ctx.lineTo(x + 8, y + 3.5)
    ctx.stroke()
  }
}

const drawActiveMark = (ctx: CanvasRenderingContext2D, man: ManMark) => {
  const beat = ((performance.now() / 1000) % ACTIVE_BEAT) / ACTIVE_BEAT
  const top = man.sy - 18 - (Math.sin(beat * Math.PI * 2) + 1) * 3
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(man.sx - 9, top - 11)
  ctx.lineTo(man.sx + 9, top - 11)
  ctx.lineTo(man.sx, top)
  ctx.closePath()
  ctx.fillStyle = '#f2c94c'
  ctx.shadowColor = 'rgba(255, 220, 120, 0.9)'
  ctx.shadowBlur = 8
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#3b2a18'
  ctx.stroke()
  ctx.restore()
}

/** The square of the man whose turn it is: solid gold, with a glowing rim that breathes. */
const drawActiveSquare = (ctx: CanvasRenderingContext2D, corners: readonly { x: number; y: number }[]) => {
  const beat = ((performance.now() / 1000) % ACTIVE_BEAT) / ACTIVE_BEAT
  const swell = (Math.sin(beat * Math.PI * 2) + 1) / 2
  ctx.save()
  ctx.beginPath()
  corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)))
  ctx.closePath()
  ctx.fillStyle = `rgba(242, 201, 76, ${0.45 + swell * 0.2})`
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#ffe08a'
  ctx.shadowColor = 'rgba(255, 210, 100, 1)'
  ctx.shadowBlur = 8 + swell * 10
  ctx.stroke()
  ctx.restore()
}

const sameSquare = (a: Square, b: Square): boolean => a.col === b.col && a.row === b.row

/**
 * The deck board drawn on the planks: a faint line round every square; the
 * squares where a man may be set out or may walk, lit gold; the foes he can
 * reach, ringed, with his chance when he would shoot; and over every man a
 * little bar of health, with a gold bead while his pistol is still loaded.
 */
const drawDeckMarks = (ctx: CanvasRenderingContext2D, crews: DeckCrews, view: DeckView | undefined) => {
  const outline = (corners: readonly { x: number; y: number }[]) => {
    ctx.beginPath()
    corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)))
    ctx.closePath()
  }
  const has = (list: readonly Square[] | undefined, at: Square) => list?.some((sq) => sameSquare(sq, at)) ?? false
  ctx.lineJoin = 'round'
  for (const { at, corners } of crews.squares) {
    outline(corners)
    const lit = has(view?.steps, at) || has(view?.free, at)
    const cut = has(view?.cuts, at)
    const take = has(view?.captures, at)
    const shot = view?.shots.some((s) => sameSquare(s.at, at)) ?? false
    if (lit) {
      ctx.fillStyle = 'rgba(244, 214, 140, 0.42)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 240, 200, 0.8)'
      ctx.lineWidth = 1.2
    } else if (take) {
      // A running foe in reach: olive, to take alive rather than cut down.
      ctx.fillStyle = 'rgba(122, 132, 72, 0.45)'
      ctx.fill()
      ctx.strokeStyle = '#e9e2b0'
      ctx.lineWidth = 2
    } else if (cut || shot) {
      ctx.fillStyle = 'rgba(165, 68, 42, 0.38)'
      ctx.fill()
      ctx.strokeStyle = '#f0c27a'
      ctx.lineWidth = 2
    } else {
      ctx.strokeStyle = 'rgba(40, 28, 16, 0.28)'
      ctx.lineWidth = 0.8
    }
    ctx.stroke()
  }
  const mine = view?.activeAt && crews.squares.find((s) => sameSquare(s.at, view.activeAt!))
  if (mine) drawActiveSquare(ctx, mine.corners)
  for (const man of crews.men) {
    const width = 22
    const left = man.sx - width / 2
    if (man.active) drawActiveMark(ctx, man)
    ctx.fillStyle = 'rgba(29, 26, 23, 0.75)'
    ctx.fillRect(left - 1, man.sy - 1, width + 2, 5)
    ctx.fillStyle = man.health > 0.5 ? '#a9b77a' : man.health > 0.25 ? '#d8b45a' : '#c4703f'
    ctx.fillRect(left, man.sy, width * Math.max(0, man.health), 3)
    ctx.fillStyle = man.side === 'us' ? '#46525a' : '#8a3b2a'
    ctx.fillRect(left, man.sy + 3, width, 1)
    if (man.loaded) {
      ctx.fillStyle = '#e8c15a'
      ctx.beginPath()
      ctx.arc(left + width + 4, man.sy + 1.5, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // Role letters and heart marks last, so a neighbour's bead never hides them.
  for (const man of crews.men) {
    const left = man.sx - 11
    if (man.heart) drawHeart(ctx, man.sx + 23, man.sy - 2, man.heart)
    drawMenCount(ctx, man)
    const badge = ROLE_BADGE[man.role]
    if (badge) {
      ctx.beginPath()
      ctx.arc(left - 7, man.sy + 1.5, 5.5, 0, Math.PI * 2)
      ctx.fillStyle = '#f4e9cc'
      ctx.fill()
      ctx.lineWidth = 1
      ctx.strokeStyle = man.side === 'us' ? '#1f272c' : '#4a1d12'
      ctx.stroke()
      ctx.fillStyle = '#2b2118'
      ctx.font = 'bold 8px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(badge, left - 7, man.sy + 2)
    }
  }
  // The chance of each shot, over the man it would be fired at.
  ctx.font = 'bold 12px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  for (const shot of view?.shots ?? []) {
    const square = crews.squares.find((s) => sameSquare(s.at, shot.at))
    if (!square) continue
    const text = `${Math.round(shot.chance * 100)}%`
    const y = square.centre.y - 34
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(29, 26, 23, 0.85)'
    ctx.strokeText(text, square.centre.x, y)
    ctx.fillStyle = '#fbeacb'
    ctx.fillText(text, square.centre.x, y)
  }
  drawFloats(ctx, crews, view?.floats ?? [])
}

/** When each float was first drawn, so it rises and fades from its own start. */
const floatBorn = new Map<number, number>()
/** Seconds a float takes to rise and fade; the deck board drops it soon after. */
const FLOAT_SECONDS = 1.1
const FLOAT_COLOUR = { hurt: '#ffd9b0', miss: '#f4efe6', fall: '#f4efe6', guard: '#f6e3b0', heal: '#d5dfa8' } as const

/** Damage, misses and falls rising off the deck; a critical hit bigger and in hot gold. */
const drawFloats = (ctx: CanvasRenderingContext2D, crews: DeckCrews, floats: readonly DeckFloat[]) => {
  const now = performance.now() / 1000
  const live = new Set(floats.map((f) => f.key))
  for (const key of floatBorn.keys()) if (!live.has(key)) floatBorn.delete(key)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  for (const float of floats) {
    const square = crews.squares.find((s) => sameSquare(s.at, float.at))
    if (!square) continue
    const born = floatBorn.get(float.key) ?? now
    floatBorn.set(float.key, born)
    const age = Math.min(1, (now - born) / FLOAT_SECONDS)
    const size = float.crit ? 22 : 15
    const y = square.centre.y - 40 - age * 26
    ctx.globalAlpha = 1 - age * age
    ctx.font = `bold ${size}px sans-serif`
    ctx.lineWidth = float.crit ? 4 : 3
    ctx.strokeStyle = 'rgba(29, 26, 23, 0.9)'
    ctx.strokeText(float.text, square.centre.x, y)
    ctx.fillStyle = float.crit ? '#ffb347' : FLOAT_COLOUR[float.tone]
    ctx.fillText(float.text, square.centre.x, y)
  }
  ctx.globalAlpha = 1
}
