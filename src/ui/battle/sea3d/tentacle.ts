import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhongMaterial,
  TorusGeometry,
  Vector3,
} from 'three'

/**
 * One arm of the Kraken: a tapering tube bent along whatever curve it is
 * given each frame, dark and mottled on the back, pale beneath, with two rows
 * of suckers down the pale side.
 */
export type Tentacle = {
  group: Group
  /** The curve to bend along, root first; `belly` is the way the suckers face at each point. */
  bend: (points: readonly Vector3[], belly: readonly Vector3[]) => void
  dispose: () => void
}

/** Points a curve must have. */
export const RINGS = 40
const SIDES = 12
const SUCKERS = 22

export const SKIN = {
  back: new Color('#5a2f2a'),
  spot: new Color('#34201f'),
  flank: new Color('#8a4b3a'),
  belly: new Color('#d3a98a'),
  sucker: new Color('#e6cdb0'),
} as const

/** A repeatable roughness for the skin, 0 to 1. */
export const mottle = (a: number, b: number): number => {
  const h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return h - Math.floor(h)
}

/** Wet skin: every part of the beast wears it. */
export const createSkin = (): MeshPhongMaterial =>
  new MeshPhongMaterial({ vertexColors: true, shininess: 46, specular: new Color('#7f8f8c') })

export const createTentacle = (
  skin: MeshPhongMaterial,
  thickness: number,
  seed: number,
): Tentacle => {
  const count = RINGS * (SIDES + 1)
  const position = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  const normal = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  const colour = new BufferAttribute(new Float32Array(count * 3), 3)
  const index: number[] = []
  const ink = new Color()
  /** How thick the arm is at each ring, and the lumps on its skin. */
  const radius = (ring: number): number => {
    const s = ring / (RINGS - 1)
    return (
      thickness *
      (0.07 + 0.93 * Math.pow(1 - s, 0.8)) *
      (1 + 0.35 * Math.max(0, 0.1 - s) * 10 * 0.6)
    )
  }
  const lump = new Float32Array(count)
  for (let ring = 0; ring < RINGS; ring++) {
    for (let side = 0; side <= SIDES; side++) {
      const at = ring * (SIDES + 1) + side
      // Side 0 is the middle of the belly; half-way round is the spine.
      const round = (side % SIDES) / SIDES
      const spine = 0.5 - 0.5 * Math.cos(round * Math.PI * 2)
      const rough = mottle(ring + seed * 31, side % SIDES)
      lump[at] = 1 + (rough - 0.5) * 0.12 * spine
      if (spine < 0.22) ink.copy(SKIN.belly)
      else {
        ink.copy(SKIN.flank).lerp(SKIN.back, Math.min(1, (spine - 0.22) * 1.8))
        if (rough > 0.62) ink.lerp(SKIN.spot, 0.85)
        else if (rough < 0.2) ink.lerp(SKIN.belly, 0.28)
      }
      colour.setXYZ(at, ink.r, ink.g, ink.b)
      if (ring < RINGS - 1 && side < SIDES) {
        const up = at + SIDES + 1
        index.push(at, at + 1, up, at + 1, up + 1, up)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', position)
  geometry.setAttribute('normal', normal)
  geometry.setAttribute('color', colour)
  geometry.setIndex(index)
  const tube = new Mesh(geometry, skin)
  tube.frustumCulled = false

  const suckerGeometry = new TorusGeometry(1, 0.42, 5, 9)
  const suckerMaterial = new MeshPhongMaterial({
    color: SKIN.sucker,
    shininess: 60,
    specular: new Color('#8a8a80'),
  })
  const suckers = new InstancedMesh(suckerGeometry, suckerMaterial, SUCKERS * 2)
  suckers.frustumCulled = false

  const group = new Group()
  group.add(tube, suckers)

  const along = new Vector3()
  const face = new Vector3()
  const across = new Vector3()
  const out = new Vector3()
  const spot = new Vector3()
  const matrix = new Matrix4()

  /** The frame of the curve at a ring: which way it runs, faces, and lies across. */
  const frameAt = (points: readonly Vector3[], belly: readonly Vector3[], ring: number) => {
    const before = points[Math.max(0, ring - 1)]
    const after = points[Math.min(RINGS - 1, ring + 1)]
    const wanted = belly[ring]
    if (!before || !after || !wanted) return
    along.subVectors(after, before).normalize()
    face.copy(wanted).addScaledVector(along, -wanted.dot(along)).normalize()
    across.crossVectors(along, face)
  }

  const bend: Tentacle['bend'] = (points, belly) => {
    for (let ring = 0; ring < RINGS; ring++) {
      const centre = points[ring]
      if (!centre) continue
      frameAt(points, belly, ring)
      const r = radius(ring)
      for (let side = 0; side <= SIDES; side++) {
        const at = ring * (SIDES + 1) + side
        const turn = ((side % SIDES) / SIDES) * Math.PI * 2
        out.copy(face).multiplyScalar(Math.cos(turn)).addScaledVector(across, Math.sin(turn))
        const size = r * (lump[at] ?? 1)
        position.setXYZ(
          at,
          centre.x + out.x * size,
          centre.y + out.y * size,
          centre.z + out.z * size,
        )
        normal.setXYZ(at, out.x, out.y, out.z)
      }
    }
    position.needsUpdate = true
    normal.needsUpdate = true
    for (let i = 0; i < SUCKERS; i++) {
      const s = 0.1 + (i / SUCKERS) * 0.86
      const ring = Math.min(RINGS - 1, Math.round(s * (RINGS - 1)))
      const centre = points[ring]
      if (!centre) continue
      frameAt(points, belly, ring)
      const r = radius(ring)
      const size = r * 0.27
      for (const row of [-1, 1]) {
        out
          .copy(face)
          .multiplyScalar(0.9)
          .addScaledVector(across, row * 0.42)
          .normalize()
        spot.copy(centre).addScaledVector(out, r * 0.98)
        // A ring lies in its own x and y, so its z looks out from the skin.
        matrix
          .makeBasis(along, across, out)
          .scale(across.set(size, size, size))
          .setPosition(spot)
        frameAt(points, belly, ring)
        suckers.setMatrixAt(i * 2 + (row + 1) / 2, matrix)
      }
    }
    suckers.instanceMatrix.needsUpdate = true
  }

  return {
    group,
    bend,
    dispose: () => {
      geometry.dispose()
      suckerGeometry.dispose()
      suckerMaterial.dispose()
      suckers.dispose()
    },
  }
}
