import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Path,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type BufferGeometry,
  type Material,
} from 'three'
import type { ShipTypeId } from '../../../data/ships.ts'
import { BROADSIDES, gunsOn, turnBetween, type Vessel } from '../../../engine/liveBattle.ts'
import { BUILDS, type Build, type Mast } from '../../ships/shipBuilds.ts'
import type { ShipLook } from '../../ships/shipLooks.ts'

/**
 * A ship built of plain shapes for the 3D battle sea: a hull lofted from the
 * same outline the flat battle draws, a planked deck, castles fore and aft,
 * masts with sails that belly and swing to the wind, guns run out of the
 * ports. Bow along +x, waterline at y = 0, one sea yard to a unit.
 */
export type ShipModel = {
  /** Placed and turned on the sea. */
  root: Group
  /** Rolls and pitches inside the root, and sinks. */
  body: Group
  /** Each mast's sails, scaled as they are set, furled or torn. */
  rigs: readonly Rig[]
  pennant: Mesh
  hullMaterial: MeshLambertMaterial
  shadow: Mesh
  /** The deck's height, for the scene to tell where guns and balls sit. */
  deck: number
  /** The top of the tallest mast, for the bars that hang above her. */
  top: number
  /** The open waist of her deck between the castles, where her crew can fight. */
  plan: DeckPlan
  look: ShipLook
  type: ShipTypeId
  dispose: () => void
}

type Rig = { mast: Mast; pivot: Group; sails: Mesh[]; square: boolean }

const DECK = '#a68a64'
const MAST = '#4a3019'
const IRON = '#1d1a17'

/** How tall the drawings' heights stand against their lengths: a touch squat reads better from aloft. */
const UPRIGHT = 0.8

/** Geometries every ship of a kind shares, made once. */
const shared = {
  gun: new CylinderGeometry(0.55, 0.7, 4.2, 6).rotateZ(Math.PI / 2),
  spar: new CylinderGeometry(0.35, 0.35, 1, 5),
  mast: new CylinderGeometry(0.55, 0.85, 1, 6),
  box: new BoxGeometry(1, 1, 1),
}

let plankTexture: CanvasTexture | undefined

/** Pale planks with dark seams, drawn once on a little canvas. */
const planks = (): CanvasTexture => {
  if (plankTexture) return plankTexture
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = DECK
    ctx.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 210, 0.08)' : 'rgba(60, 36, 16, 0.08)'
      ctx.fillRect(0, i * 8, 64, 8)
      ctx.fillStyle = 'rgba(60, 36, 16, 0.45)'
      ctx.fillRect(0, i * 8, 64, 1)
      ctx.fillRect(((i * 23) % 64) | 0, i * 8, 1, 8)
    }
  }
  plankTexture = new CanvasTexture(canvas)
  plankTexture.colorSpace = SRGBColorSpace
  plankTexture.wrapS = RepeatWrapping
  plankTexture.wrapT = RepeatWrapping
  plankTexture.repeat.set(0.08, 0.12)
  return plankTexture
}

/** The hull outline the flat battle draws, bow to +x, centred on her middle. */
const outline = <T extends Shape | Path>(path: T, length: number, beam: number): T => {
  const l = length / 2
  const b = beam / 2
  path.moveTo(l, 0)
  path.quadraticCurveTo(l * 0.45, -b * 1.05, -l * 0.2, -b)
  path.lineTo(-l * 0.92, -b * 0.82)
  path.quadraticCurveTo(-l * 1.02, 0, -l * 0.92, b * 0.82)
  path.lineTo(-l * 0.2, b)
  path.quadraticCurveTo(l * 0.45, b * 1.05, l, 0)
  return path
}

/** A shape drawn in x and across, stood on the sea: across becomes z, extruded height becomes y. */
const lieFlat = <G extends BufferGeometry>(geometry: G): G => geometry.rotateX(-Math.PI / 2)

/** A sail of canvas between two yards, square across the ship, bellied forward when full. */
const squareSail = (width: number, height: number): PlaneGeometry => {
  const geometry = new PlaneGeometry(width, height, 6, 3)
  geometry.rotateY(Math.PI / 2)
  // Full of wind: the middle bellies forward, most at the foot.
  const at = geometry.attributes.position
  if (at) {
    for (let i = 0; i < at.count; i++) {
      const across = at.getZ(i) / (width / 2)
      const up = at.getY(i) / (height / 2)
      at.setX(i, width * 0.13 * (1 - across * across) * (0.75 - 0.25 * up))
    }
    geometry.computeVertexNormals()
  }
  return geometry
}

/** A fore-and-aft sail (lateen, gaff or junk matting) along the keel from the mast. */
const foreAftSail = (mast: Mast, height: number, reach: number): ShapeGeometry => {
  const shape = new Shape()
  if (mast.rig === 'lateen') {
    // The long yard slants from low forward to high aft; the sail hangs below it.
    shape.moveTo(reach * 0.55, height * 0.25)
    shape.lineTo(-reach * 0.75, height * 1.05)
    shape.lineTo(-reach * 0.35, height * 0.12)
    shape.closePath()
  } else if (mast.rig === 'junk') {
    shape.moveTo(reach * 0.15, height * 0.15)
    shape.lineTo(reach * 0.2, height * 0.95)
    shape.lineTo(-reach * 0.55, height * 0.9)
    shape.lineTo(-reach * 0.6, height * 0.12)
    shape.closePath()
  } else {
    // Gaff: a four-sided sail abaft the mast.
    shape.moveTo(0, height * 0.12)
    shape.lineTo(0, height * 0.8)
    shape.lineTo(-reach * 0.65, height * 0.98)
    shape.lineTo(-reach * 0.7, height * 0.1)
    shape.closePath()
  }
  const geometry = new ShapeGeometry(shape, 4)
  // Bellied out to leeward, so seen from aloft the sail shows its curve and not just its edge.
  const at = geometry.attributes.position
  if (at) {
    for (let i = 0; i < at.count; i++) {
      const up = Math.max(0, at.getY(i) / height)
      const along = at.getX(i) / reach
      at.setZ(i, reach * 0.22 * up * (1 - Math.min(1, along * along * 2)))
    }
    geometry.computeVertexNormals()
  }
  return geometry
}

/**
 * The open deck of a ship, in her own measure (x forward from her middle):
 * from the break of the quarterdeck to the forecastle, and how far each side
 * of the keel the planks run inside the bulwarks at any point along her.
 */
export type DeckPlan = { aft: number; fore: number; halfAt: (x: number) => number }

/** Half the width of the planking inside the bulwarks at `x`, by the same outline the bulwark is cut from. */
const deckHalfWidth = (length: number, beam: number, x: number): number => {
  const l = (length * 0.9) / 2
  const b = (beam * 0.78) / 2
  if (x >= l) return 0
  if (x <= -l * 0.92) return b * 0.82
  if (x <= -l * 0.2) return b * 0.82 + ((x + l * 0.92) / (l * 0.72)) * b * 0.18
  // Forward of the widest point the side curves in to the stem: the bulwark's own curve, followed.
  let previous = { x: -l * 0.2, y: b }
  for (let i = 1; i <= 24; i++) {
    const t = i / 24
    const px = (1 - t) * (1 - t) * (-l * 0.2) + 2 * (1 - t) * t * (l * 0.45) + t * t * l
    const py = (1 - t) * (1 - t) * b + 2 * (1 - t) * t * (b * 1.05)
    if (px >= x) {
      const f = (x - previous.x) / Math.max(1e-6, px - previous.x)
      return previous.y + (py - previous.y) * f
    }
    previous = { x: px, y: py }
  }
  return 0
}

/** Builds a ship of this type in these colours, sized to the battle's hull. */
export const buildShip = (ship: Vessel, look: ShipLook): ShipModel => {
  const build: Build = BUILDS[ship.type]
  const { length, beam } = ship
  const k = length / 2 / build.half
  const deck = Math.max(3, build.deck * k * UPRIGHT * 0.75)
  const owned: (BufferGeometry | Material)[] = []
  const keep = <T extends BufferGeometry | Material>(thing: T): T => {
    owned.push(thing)
    return thing
  }

  const root = new Group()
  const body = new Group()
  root.add(body)

  const hullMaterial = keep(new MeshLambertMaterial({ color: look.hull }))
  const deckMaterial = keep(new MeshLambertMaterial({ map: planks() }))
  const sailMaterial = keep(
    new MeshLambertMaterial({
      color: look.sail,
      emissive: new Color(look.sail).multiplyScalar(0.3),
      side: DoubleSide,
      transparent: true,
    }),
  )
  const mastMaterial = keep(new MeshLambertMaterial({ color: MAST }))
  const ironMaterial = keep(new MeshLambertMaterial({ color: IRON }))

  // The hull below the bulwarks: solid, sitting a little into the water.
  const below = 1.6
  const hull = new Mesh(
    keep(
      lieFlat(
        new ExtrudeGeometry(outline(new Shape(), length, beam), {
          depth: deck + below,
          bevelEnabled: true,
          bevelThickness: 0.6,
          bevelSize: 0.8,
          bevelSegments: 1,
          curveSegments: 8,
        }),
      ).translate(0, -below, 0),
    ),
    hullMaterial,
  )
  body.add(hull)

  // The bulwark: a rim round the deck, the hull's outline with the deck cut out.
  const rim = outline(new Shape(), length, beam)
  rim.holes.push(outline(new Path(), length * 0.9, beam * 0.78))
  const rimGeometry = keep(
    lieFlat(new ExtrudeGeometry(rim, { depth: 1.4, bevelEnabled: false, curveSegments: 8 })),
  )
  const bulwark = new Mesh(rimGeometry, hullMaterial)
  bulwark.position.y = deck + 0.6
  body.add(bulwark)
  // A painted rail along the top of the bulwark, where she has one.
  if (look.trim) {
    const rail = new Mesh(rimGeometry, keep(new MeshLambertMaterial({ color: look.trim })))
    rail.scale.y = 0.25
    rail.position.y = deck + 2
    body.add(rail)
  }

  const deckPlane = new Mesh(
    keep(lieFlat(new ShapeGeometry(outline(new Shape(), length * 0.92, beam * 0.8), 8))).translate(
      0,
      deck + 0.62,
      0,
    ),
    deckMaterial,
  )
  body.add(deckPlane)

  // Castles at the stern and bow, decked over.
  const castle = (from: number, to: number, height: number, width: number) => {
    if (height <= 0.5) return
    const box = new Mesh(shared.box, hullMaterial)
    box.scale.set(to - from, height, width)
    box.position.set((from + to) / 2, deck + 0.6 + height / 2, 0)
    body.add(box)
    const top = new Mesh(shared.box, deckMaterial)
    top.scale.set((to - from) * 0.9, 0.2, width * 0.86)
    top.position.set((from + to) / 2, deck + 0.7 + height, 0)
    body.add(top)
  }
  const raise = (h: number) => Math.max(0, (h - build.deck) * k * UPRIGHT * 0.7)
  const sternEnd = raise(build.stern.height) > 0.5 ? -length * 0.47 + build.stern.length * k : -length * 0.4
  const bowStart = raise(build.bow.height) > 0.5 ? length * 0.42 - build.bow.length * k : length * 0.3
  const plan: DeckPlan = {
    aft: Math.max(-length * 0.4, sternEnd + 0.6),
    fore: Math.min(length * 0.3, bowStart - 0.6),
    halfAt: (x) => Math.max(0, deckHalfWidth(length, beam, x) - 0.35),
  }
  castle(-length * 0.47, -length * 0.47 + build.stern.length * k, raise(build.stern.height), beam * 0.72)
  castle(length * 0.42 - build.bow.length * k, length * 0.42, raise(build.bow.height), beam * 0.42)

  // Guns run out of the ports, as many each side as she carries (to a sensible number).
  for (const side of BROADSIDES) {
    const guns = Math.min(8, gunsOn(ship.cannons, side))
    const z = (side === 'port' ? -1 : 1) * (beam / 2 + 0.6)
    for (let i = 0; i < guns; i++) {
      const x = guns > 1 ? (i / (guns - 1) - 0.5) * length * 0.55 : 0
      const gun = new Mesh(shared.gun, ironMaterial)
      gun.rotation.y = Math.PI / 2
      gun.position.set(x, deck - 0.4, z)
      body.add(gun)
    }
  }

  // The bowsprit, raking up from the stem.
  if (build.bowsprit) {
    const sprit = new Mesh(shared.spar, mastMaterial)
    sprit.scale.set(1, length * 0.28, 1)
    sprit.rotation.z = -Math.PI / 2 + 0.35
    sprit.position.set(length * 0.55, deck + 2.5, 0)
    body.add(sprit)
  }

  // Masts and their sails, each rig on a pivot that swings to the wind.
  let top = deck
  const rigs: Rig[] = build.masts.map((mast) => {
    const height = mast.height * k * UPRIGHT
    const x = mast.x * k
    top = Math.max(top, deck + height)
    const pole = new Mesh(shared.mast, mastMaterial)
    pole.scale.set(1, height, 1)
    pole.position.set(x, deck + height / 2, 0)
    if (mast.rake) pole.rotation.z = -((mast.rake * Math.PI) / 180)
    body.add(pole)

    const pivot = new Group()
    pivot.position.set(x, deck, 0)
    body.add(pivot)
    const square = mast.rig === 'square'
    const sails: Mesh[] = []
    if (square) {
      const tiers = mast.tiers ?? 1
      const span = beam * (1.1 + mast.height / 22)
      const tall = (height * 0.78) / tiers
      for (let t = 0; t < tiers; t++) {
        // Each sail higher up is a little narrower, like topsails over courses.
        const width = span * (1 - t * 0.18)
        const sail = new Mesh(keep(squareSail(width, tall * 0.92)), sailMaterial)
        sail.position.y = height * 0.18 + tall * (t + 0.5)
        sail.userData.rest = sail.position.y
        sails.push(sail)
        pivot.add(sail)
        const yard = new Mesh(shared.spar, mastMaterial)
        yard.scale.set(1, width + 2, 1)
        yard.rotation.x = Math.PI / 2
        yard.position.y = sail.position.y + tall * 0.47
        pivot.add(yard)
      }
    } else {
      const sail = new Mesh(keep(foreAftSail(mast, height, length * 0.42)), sailMaterial)
      sails.push(sail)
      pivot.add(sail)
    }
    return { mast, pivot, sails, square }
  })

  // The pennant at the tallest masthead, streaming downwind.
  const main = rigs.reduce<Rig | undefined>((tallest, rig) =>
    !tallest || rig.mast.height > tallest.mast.height ? rig : tallest, undefined)
  const mainX = (main?.mast.x ?? 0) * k
  const pennant = new Mesh(
    keep(new PlaneGeometry(12, 2.2).translate(6, 0, 0)),
    keep(new MeshBasicMaterial({ color: look.pennant, side: DoubleSide })),
  )
  pennant.position.set(mainX, top + 1, 0)
  body.add(pennant)

  // A shadow on the water, lying flat at the waterline.
  const shadow = new Mesh(
    keep(lieFlat(new ShapeGeometry(outline(new Shape(), length * 1.05, beam * 1.3), 8))),
    keep(new MeshBasicMaterial({ color: '#14201f', transparent: true, opacity: 0.28, depthWrite: false })),
  )
  shadow.position.y = 0.1
  shadow.renderOrder = 1

  return {
    root,
    body,
    rigs,
    pennant,
    hullMaterial,
    shadow,
    deck,
    top,
    plan,
    look,
    type: ship.type,
    dispose: () => {
      for (const thing of owned) thing.dispose()
    },
  }
}

const hullColour = new Color()
const scorched = new Color('#2a1d12')

/**
 * Sets the model as the ship stands this moment: where she is, how she heels
 * and rolls, the sails she carries and how torn they are, the wind in her pennant.
 */
export const poseShip = (
  model: ShipModel,
  ship: Vessel,
  wind: number,
  time: number,
  fate: { sunk: number; struck: boolean; lashed?: boolean },
): void => {
  const { root, body } = model
  root.position.set(ship.x, 0, ship.y)
  root.rotation.y = -ship.heading
  const seed = ship.maxHull * 0.37 + ship.length
  // She heels away from the helm and rolls on the swell; sinking, she lists and settles.
  const heel = ship.helm * 0.07 * Math.min(1, ship.speed / 20)
  body.rotation.x = Math.sin(time * 1.3 + seed) * 0.035 + heel + fate.sunk * 0.45
  body.rotation.z = Math.sin(time * 0.9 + seed * 2) * 0.02 - fate.sunk * 0.2
  body.position.y = Math.sin(time * 1.1 + seed) * 0.25 - fate.sunk * (model.deck + model.top * 0.9)

  const hurt = 1 - Math.max(0, ship.hull) / ship.maxHull
  hullColour.set(model.look.hull).lerp(scorched, Math.min(0.6, hurt * 0.7))
  model.hullMaterial.color.copy(hullColour)

  // Yards braced round to the wind, as far as the rigging lets them.
  const windHere = turnBetween(ship.heading, wind)
  const trim = Math.max(-0.75, Math.min(0.75, windHere))
  // Struck, or lashed to another ship for the fight on deck: the sails are taken in.
  const set = fate.struck || fate.lashed ? 0.05 : ([0.12, 0.6, 1][ship.sails] ?? 1)
  const torn = 0.45 + 0.55 * ship.rigging
  for (const rig of model.rigs) {
    // Lashed for the fight on deck, the yards are sent down so the decks lie open to view.
    rig.pivot.visible = !fate.lashed
    rig.pivot.rotation.y = rig.square ? -trim : -trim * 0.9
    for (const sail of rig.sails) {
      if (rig.square) {
        // Furled sails gather up under their yards.
        sail.scale.set(1 + (set - 1) * 0.1, set * torn + 0.02, torn)
        const rest = typeof sail.userData.rest === 'number' ? sail.userData.rest : sail.position.y
        const tall = (sail.geometry as PlaneGeometry).parameters.height
        sail.position.y = rest + (tall * (1 - set * torn)) / 2
        sail.position.x = set * 1.6
        sail.rotation.y = Math.sin(time * 2 + seed) * 0.02
      } else {
        sail.scale.set(0.3 + 0.7 * set * torn, Math.max(0.4, set), 1)
      }
    }
    const material = rig.sails[0]?.material
    if (material instanceof MeshLambertMaterial) material.opacity = 0.55 + 0.45 * ship.rigging
  }
  model.pennant.rotation.y = -windHere + Math.sin(time * 6 + seed) * 0.15
  model.pennant.visible = !fate.struck && !fate.lashed

}
