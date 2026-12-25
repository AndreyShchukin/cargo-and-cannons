import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  LineSegments,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { STORM_SHIP, WAVE_WARNING } from '../../../data/stormGame.ts'
import type { ShipTypeId } from '../../../data/ships.ts'
import { vessel } from '../../../engine/liveBattle.ts'
import {
  isHoldingFast,
  isReadyFor,
  wavesAhead,
  type StormRun,
  type Wave,
} from '../../../engine/stormGame.ts'
import { createPuffs, type Rgb } from '../../battle/sea3d/puffs.ts'
import { buildShip, poseShip } from '../../battle/sea3d/shipModel.ts'
import { createWater } from '../../battle/sea3d/water.ts'
import { PLAYER_LOOK } from '../../ships/shipLooks.ts'
import type { AdventureStage, StageMaker } from '../useAdventure.ts'
import { createSailor } from './sailorFigure.ts'
import { clamp01, createPacer, createPen, hash, smooth } from './stageKit.ts'
import {
  bearingOf,
  createWaveHill,
  offOf,
  swellUnder,
  WAVE_SHAPE,
  type SeaColours,
} from './stormWaves.ts'

/** The storm seen from over the ship's own stern: low cloud, rain across the view, and the great waves coming on. */

const FOAM: Rgb = [0.88, 0.91, 0.88]
const MIST = '#66767a'
const CLOUD = '#262f38'
const SEA: SeaColours = {
  deep: '#1d3438',
  shallow: '#557873',
  foam: '#e6e9df',
  mist: { colour: MIST, near: 210, far: 640 },
}
const SUN = new Vector3(-0.5, 0.62, -0.6)
const READY = '#d8e6a8'
const NOT_READY = '#f0b070'
const SHAKE_SECONDS = 0.7
const RAIN = 520
/** Seconds what went over the side is seen in the water. */
const OVERBOARD = 3.2

const createSky = () => {
  const geometry = new SphereGeometry(2200, 24, 14)
  const uniforms = {
    uMist: { value: new Color(MIST) },
    uTop: { value: new Color(CLOUD) },
    uTime: { value: 0 },
    uFlash: { value: 0 },
  }
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec3 vWay;
      uniform vec3 uMist;
      uniform vec3 uTop;
      uniform float uTime;
      uniform float uFlash;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.7, 31.7))) * 437.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        vec3 way = normalize(vWay);
        float up = max(0.0, way.y);
        vec2 p = way.xz / (up + 0.16) * 1.5 - vec2(uTime * 0.09, 0.0);
        float cloud = noise(p) * 0.55 + noise(p * 2.4) * 0.3 + noise(p * 5.1) * 0.15;
        vec3 colour = mix(uMist, uTop, smoothstep(0.0, 0.34, up));
        colour = mix(colour, uTop * 0.55, smoothstep(0.45, 0.8, cloud) * smoothstep(0.03, 0.2, up) * 0.8);
        colour += vec3(0.5, 0.55, 0.6) * uFlash * smoothstep(0.35, 0.7, cloud) * smoothstep(0.0, 0.2, up);
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = -1
  mesh.frustumCulled = false
  return { mesh, uniforms, dispose: () => (geometry.dispose(), material.dispose()) }
}

/** Slanting strokes of rain in a box about the eye. */
const createRain = () => {
  const geometry = new BufferGeometry()
  const places = new Float32Array(RAIN * 6)
  const ends = new Float32Array(RAIN * 2)
  for (let i = 0; i < RAIN; i++) {
    for (let end = 0; end < 2; end++) {
      places.set([hash(i), hash(i * 3.1), hash(i * 7.7)], (i * 2 + end) * 3)
      ends[i * 2 + end] = end
    }
  }
  geometry.setAttribute('position', new BufferAttribute(places, 3))
  geometry.setAttribute('tail', new BufferAttribute(ends, 1))
  const uniforms = { uTime: { value: 0 }, uEye: { value: new Vector3() } }
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float tail;
      uniform float uTime;
      uniform vec3 uEye;
      varying float vTail;
      void main() {
        vec3 box = vec3(170.0, 110.0, 170.0);
        vec3 fall = vec3(-70.0, -150.0, 26.0);
        vec3 at = mod(position * box + fall * uTime - uEye, box) - box * 0.5 + uEye;
        at -= normalize(fall) * tail * 6.0;
        vTail = tail;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying float vTail;
      void main() { gl_FragColor = vec4(0.82, 0.87, 0.88, 0.32 * (1.0 - vTail)); }`,
  })
  const lines = new LineSegments(geometry, material)
  lines.frustumCulled = false
  lines.renderOrder = 6
  return { lines, uniforms, dispose: () => (geometry.dispose(), material.dispose()) }
}

/** The lightning's glow in the clouds, 0 to 1: slow to fade, and never more than one in some seconds. */
const lightningAt = (time: number): number => {
  const round = Math.floor(time / 7)
  const age = time - round * 7 - 1 - hash(round + 3) * 4
  return age < 0 ? 0 : smooth(0, 0.12, age) * (1 - smooth(0.12, 0.9, age))
}

/** Makes the stage for a ship of this type. */
export const stormStageOf =
  (type: ShipTypeId): StageMaker<StormRun> =>
  (canvas, overlay) => {
    const isCalm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    const renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    })
    const scene = new Scene()
    scene.fog = new Fog(MIST, SEA.mist.near, SEA.mist.far)
    const camera = new PerspectiveCamera(48, 1, 2, 5000)
    const air = new HemisphereLight('#cfdadb', '#2a3a3c', 1.55)
    const sun = new DirectionalLight('#e8ead9', 1.5)
    const lantern = new PointLight('#ffb35c', 240, 80, 1.7)
    scene.add(air, sun, sun.target, lantern)
    const sky = createSky()
    const water = createWater({ ...SEA, isRough: true })
    const rain = createRain()
    const puffs = createPuffs(1800, false, 0.6)
    scene.add(sky.mesh, water.mesh, rain.lines, puffs.points)
    // One going by, one striking and those behind it: more are never in sight together.
    const hills = Array.from({ length: 5 }, () => createWaveHill(SEA, SUN))
    for (const { mesh } of hills) scene.add(mesh)

    const hull = { ...vessel(type, { x: 0, y: 0, heading: 0 }, 100, 30, 8, 100), sails: 0 }
    const ship = buildShip(hull, PLAYER_LOOK)
    ship.body.rotation.order = 'ZXY'
    scene.add(ship.root)

    const crateShape = new BoxGeometry(5, 4.4, 5)
    const crateWood = new MeshLambertMaterial({ color: '#8a5c30' })
    const crates = Array.from({ length: 4 }, () => {
      const crate = new Mesh(crateShape, crateWood)
      scene.add(crate)
      return crate
    })
    const man = createSailor({
      skin: '#c99368',
      shirt: '#e3d8b8',
      breeches: '#5d6a5a',
      hair: '#241912',
    })
    man.group.scale.setScalar(3.4)
    scene.add(man.group)

    const pace = createPacer()
    const pen = createPen(overlay, camera)
    const target = new Vector3()
    let lastTime = Infinity
    let across = 0
    let facing = 0
    let lift = 0

    /** The sea under the ship from all the waves about her, in her own fore-and-aft and side-to-side. */
    const rideOf = (run: StormRun) => {
      let height = 0
      let pitch = 0
      let roll = 0
      for (const wave of run.waves) {
        if (Math.abs(offOf(wave, run.time)) > 140) continue
        const under = swellUnder(wave, run.time, run.ship.y)
        const turn = bearingOf(wave) - run.ship.heading
        height = Math.max(height, under.height)
        // The bow lifts to a face coming on and drops down its back.
        pitch += Math.atan(under.slope) * Math.cos(turn)
        roll -= Math.atan(under.slope) * Math.sin(turn)
      }
      return { height, pitch, roll }
    }

    const lastStrike = (run: StormRun) => run.met.findLast(({ struck }) => struck)

    const placeShip = (run: StormRun, wear: number) => {
      const { ship: at, time } = run
      const vesselNow = {
        ...hull,
        x: at.run,
        y: at.y,
        heading: at.heading,
        speed: STORM_SHIP.speed,
        helm: at.heading / STORM_SHIP.turn,
        hull: hull.maxHull * (1 - wear),
      }
      poseShip(ship, vesselNow, 0.4, time, { sunk: 0, struck: false })
      const ride = rideOf(run)
      const strike = lastStrike(run)
      const age = strike ? time - strike.at : Infinity
      const shock = age < 1.8 ? Math.sin(age * 5) * (1 - age / 1.8) : 0
      const side = strike?.kind === 'beam' ? 1 : 0.45
      // Struck, she goes through the wave rather than over it.
      const sunk = age < 1.2 ? 1 - 0.4 * (1 - age / 1.2) : 1
      ship.root.position.y = ride.height * 0.92 * sunk + Math.sin(time * 1.7) * 1.1
      ship.body.rotation.z += Math.max(-0.5, Math.min(0.5, ride.pitch * 0.72)) + Math.sin(time * 1.4) * 0.05
      ship.body.rotation.x += ride.roll * 0.7 + shock * 0.4 * side + Math.sin(time * 1.9) * 0.05
      lantern.position.set(
        at.run - Math.cos(at.heading) * hull.length * 0.48,
        ship.root.position.y + ship.deck + 9,
        at.y - Math.sin(at.heading) * hull.length * 0.48,
      )
    }

    /** What the last wave to strike took, drifting astern. */
    const drawOverboard = (run: StormRun) => {
      const strike = lastStrike(run)
      const age = strike ? run.time - strike.at : Infinity
      const isSeen = age < OVERBOARD
      const back = run.ship.run - age * STORM_SHIP.speed * 0.42
      const bob = Math.sin(run.time * 3)
      const sink = smooth(OVERBOARD - 0.8, OVERBOARD, age) * 6
      for (const [i, crate] of crates.entries()) {
        crate.visible = isSeen && strike?.kind === 'giant'
        if (!crate.visible) continue
        const out = (i % 2 === 0 ? 1 : -1) * (12 + i * 3 + Math.min(1, age) * 9)
        crate.position.set(
          back + (i - 1.5) * 9,
          Math.max(1.4 + bob * 0.5, 14 + age * 16 - age * age * 34) - sink,
          run.ship.y + out,
        )
        crate.rotation.set(age * (1 + i * 0.3), i + age * 0.6, bob * 0.2)
      }
      man.group.visible = isSeen && strike?.kind === 'beam'
      if (!man.group.visible) return
      const wave = run.waves.find(({ id }) => id === strike?.id)
      const lee = wave?.kind === 'beam' ? -wave.side : 1
      man.group.position.set(
        back,
        Math.max(-3 + bob * 0.4, 9 + age * 14 - age * age * 34) - sink,
        run.ship.y + lee * (13 + Math.min(1, age) * 10),
      )
      man.pose({ kind: 'swim', phase: run.time * 6, effort: 0.6 })
    }

    const drawSpray = (run: StormRun) => {
      const { ship: at, time } = run
      const c = Math.cos(at.heading)
      const s = Math.sin(at.heading)
      const up = ship.root.position.y
      // The bow wave and the wake.
      for (let i = 0; i < 90; i++) {
        const life = (time * 1.1 + hash(i)) % 1
        const side = i % 2 === 0 ? 1 : -1
        const along = hull.length * (0.46 - life * 1.1)
        const out = side * (3 + life * hull.beam * 0.95)
        puffs.push(
          at.run + c * along - s * out,
          up * 0.9 + 1 + Math.sin(life * Math.PI) * 3 * hash(i * 5),
          at.y + s * along + c * out,
          4 + life * 7,
          FOAM,
          0.5 * (1 - life),
        )
      }
      // Spindrift blown off the crests near by.
      for (const wave of run.waves) {
        const off = offOf(wave, time)
        if (off > 260 || off < -60) continue
        const { height, across: wide } = WAVE_SHAPE[wave.kind]
        const bearing = bearingOf(wave)
        for (let i = 0; i < 70; i++) {
          const life = (time * 0.9 + hash(i * 1.7 + wave.id)) % 1
          const along = (hash(i * 3.3 + wave.id) - 0.5) * Math.min(260, wide)
          if (wave.kind === 'breaker' && Math.abs(along - wave.gap) < wave.half + 10) continue
          const run_ = off - 4 - life * 22
          const middle = wave.kind === 'beam' ? at.y : 0
          puffs.push(
            at.run + Math.cos(bearing) * run_ - Math.sin(bearing) * along,
            height * (0.92 + life * 0.16 - life * life * 0.5),
            middle + Math.sin(bearing) * run_ + Math.cos(bearing) * along,
            4 + life * 9,
            FOAM,
            0.42 * (1 - life),
          )
        }
      }
      // A wave breaking over her, or cut by the bow.
      for (const { at: when, struck, id } of run.met) {
        const age = time - when
        if (age > 1.5) continue
        const count = struck ? 170 : 60
        for (let i = 0; i < count; i++) {
          const j = hash(i * 1.9 + id)
          const along = struck ? (hash(i * 3.1) - 0.5) * hull.length : hull.length * 0.45
          const a = hash(i * 5.3) * Math.PI * 2
          const out = age * (struck ? 22 : 16) * j + 2
          puffs.push(
            at.run + c * along + Math.cos(a) * out,
            up + 7 + age * (struck ? 46 : 26) * hash(i * 7) - age * age * 34,
            at.y + s * along + Math.sin(a) * out,
            (struck ? 7 : 4) + age * 9,
            FOAM,
            (struck ? 0.8 : 0.5) * (1 - age / 1.5),
          )
        }
      }
    }

    const placeCamera = (run: StormRun, dt: number, width: number, tall: number) => {
      const aspect = width / tall
      const upright = clamp01((1.3 - aspect) / 0.8)
      const { ship: at, time } = run
      const [next] = wavesAhead(run)
      // It looks round towards a sea coming in from the side.
      const wanted =
        next?.kind === 'beam'
          ? next.side * (0.42 + upright * 0.2) * smooth(WAVE_WARNING, WAVE_WARNING - 1, next.at - time)
          : at.heading * 0.12
      const ease = Math.min(1, dt * 2.4)
      facing += (wanted - facing) * ease
      across += (at.y * 0.86 - across) * Math.min(1, dt * 3.5)
      lift += (ship.root.position.y * 0.75 - lift) * Math.min(1, dt * 3.2)
      camera.aspect = aspect
      camera.fov = 48 + upright * 13
      const back = 122 + upright * 58
      const high = 50 + upright * 46
      const strike = lastStrike(run)
      const age = strike ? time - strike.at : Infinity
      const jolt = !isCalm && age < SHAKE_SECONDS ? (1 - age / SHAKE_SECONDS) * 2.6 : 0
      const c = Math.cos(facing)
      const s = Math.sin(facing)
      camera.position.set(
        at.run - c * back + Math.sin(time * 61) * jolt,
        high + lift + Math.sin(time * 73) * jolt,
        across - s * back,
      )
      target.set(at.run + c * 62, 9 + lift * 0.8, across + s * 62)
      camera.lookAt(target)
      if (!isCalm) camera.rotateZ(Math.sin(time * 0.8) * 0.02)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      sky.mesh.position.set(at.run, 0, at.y)
      sun.position.set(at.run + SUN.x * 300, SUN.y * 300, at.y + SUN.z * 300)
      sun.target.position.set(at.run, 0, at.y)
      rain.uniforms.uEye.value.copy(camera.position)
    }

    /** Arrowheads on the water from the ship along the way her bow should point. */
    const drawWay = (run: StormRun, bearing: number, colour: string) => {
      const { ship: at } = run
      const c = Math.cos(bearing)
      const s = Math.sin(bearing)
      const up = ship.root.position.y * 0.6 + 2
      const place = (along: number, side: number) => ({
        x: at.run + c * along - s * side,
        up,
        y: at.y + s * along + c * side,
      })
      for (let i = 0; i < 3; i++) {
        const from = hull.length * 0.62 + i * 15 + ((run.time * 14) % 15)
        pen.shape(
          [place(from + 9, 0), place(from, 8), place(from + 3, 0), place(from, -8)],
          { fill: colour, line: 'rgba(29, 26, 23, 0.7)', width: 1.4 },
        )
      }
    }

    const drawMarks = (run: StormRun, wave: Wave | undefined) => {
      if (!wave || run.end) return
      const colour = isReadyFor(run, wave) ? READY : NOT_READY
      if (wave.kind === 'breaker') {
        const front = run.ship.run + offOf(wave, run.time)
        const near = Math.max(run.ship.run + hull.length * 0.3, front - 95)
        if (front - near < 8) return
        const place = (x: number, y: number) => ({ x, up: 1, y })
        pen.shape(
          [
            place(near, wave.gap - wave.half),
            place(front, wave.gap - wave.half),
            place(front, wave.gap + wave.half),
            place(near, wave.gap + wave.half),
          ],
          {
            fill: isReadyFor(run, wave) ? 'rgba(216, 230, 168, 0.26)' : 'rgba(240, 176, 112, 0.24)',
            line: colour,
            dash: [9, 6],
          },
        )
        return
      }
      if (wave.kind === 'beam') return drawWay(run, bearingOf(wave), colour)
      drawWay(run, 0, colour)
      const over = pen.project(run.ship.run, ship.root.position.y + ship.top + 9, run.ship.y)
      if (!over) return
      if (isHoldingFast(run)) pen.ring(over, 15, 1, READY)
      else pen.alarm(over)
    }

    const render: AdventureStage<StormRun>['render'] = ({ run, width, height: tall, ratio }) => {
      const isFresh = run.time < lastTime
      const dt = isFresh ? 0 : Math.min(0.1, run.time - lastTime)
      if (isFresh) [across, facing, lift] = [0, 0, 0]
      lastTime = run.time
      pace(renderer, width, tall, ratio)
      const flash = isCalm ? 0 : lightningAt(run.time)
      // The last seconds: the sky lightens.
      const over = run.end ? 1 : 0
      const light = 1 + flash * 0.22 + over * 0.1
      sky.uniforms.uTime.value = run.time
      sky.uniforms.uFlash.value = flash * 0.55
      air.intensity = 1.55 + flash * 0.7 + over * 0.3
      rain.uniforms.uTime.value = run.time

      const strikes = run.met.filter(({ struck }) => struck).length
      placeShip(run, Math.min(0.6, strikes * 0.05))
      drawOverboard(run)
      const at = { x: run.ship.run, y: run.ship.y }
      const shown = run.waves.filter((wave) => {
        const off = wave.at - run.time
        return off <= WAVE_WARNING + 0.6 && off > -3.1
      })
      for (const [i, hill] of hills.entries()) {
        const wave = shown[i]
        if (wave) hill.show(wave, run.time, at, light)
        else hill.hide()
      }
      water.update(at.x, at.y, run.time, Math.PI)

      puffs.clear()
      drawSpray(run)
      placeCamera(run, dt, width, tall)
      puffs.commit((tall * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360)))
      renderer.render(scene, camera)
      if (pen.begin(width, tall, ratio)) drawMarks(run, wavesAhead(run)[0])
    }

    return {
      render,
      dispose: () => {
        for (const thing of [sky, water, rain, puffs, ship, man, ...hills]) thing.dispose()
        crateShape.dispose()
        crateWood.dispose()
        renderer.dispose()
      },
    }
  }
