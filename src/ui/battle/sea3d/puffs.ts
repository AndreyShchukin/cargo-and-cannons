import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  NormalBlending,
  Points,
  ShaderMaterial,
  type Blending,
} from 'three'

/**
 * Soft round puffs drawn as points: gun smoke, spray, foam, sparks, splinters.
 * The scene empties the buffer each frame and pushes this frame's puffs, all
 * worked out afresh from the battle, so nothing here keeps a life of its own.
 */
export type Puffs = {
  points: Points
  clear: () => void
  /** A puff at a sea point, `up` yards above the water, `size` yards across. */
  push: (x: number, up: number, y: number, size: number, rgb: Rgb, alpha: number) => void
  /** Sends this frame's puffs to the screen; `pixels` is screen pixels to a sea yard (at one yard's distance, under a perspective view). */
  commit: (pixels: number) => void
  dispose: () => void
}

export type Rgb = readonly [number, number, number]

const vertexShader = /* glsl */ `
  attribute float size;
  attribute vec4 tint;
  uniform float uPixels;
  uniform float uNearer;
  varying vec4 vTint;
  void main() {
    vTint = tint;
    vec4 eye = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * eye;
    // Seen low over the water a puff would be cut in half by the sea: it is sorted as if a little nearer.
    vec4 nearer = projectionMatrix * vec4(eye.xy, eye.z + size * uNearer, 1.0);
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
    // Seen from aloft w is 1; from the deck, puffs further off are smaller.
    gl_PointSize = max(1.0, size * uPixels / gl_Position.w);
  }
`

const fragmentShader = /* glsl */ `
  precision mediump float;
  varying vec4 vTint;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float edge = 1.0 - smoothstep(0.18, 0.5, d);
    if (edge <= 0.01) discard;
    gl_FragColor = vec4(vTint.rgb, vTint.a * edge);
  }
`

export const createPuffs = (capacity: number, additive = false, nearer = 0): Puffs => {
  const position = new Float32Array(capacity * 3)
  const size = new Float32Array(capacity)
  const tint = new Float32Array(capacity * 4)
  const geometry = new BufferGeometry()
  const positionAttr = new BufferAttribute(position, 3)
  const sizeAttr = new BufferAttribute(size, 1)
  const tintAttr = new BufferAttribute(tint, 4)
  geometry.setAttribute('position', positionAttr)
  geometry.setAttribute('size', sizeAttr)
  geometry.setAttribute('tint', tintAttr)
  geometry.setDrawRange(0, 0)
  const blending: Blending = additive ? AdditiveBlending : NormalBlending
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uPixels: { value: 1 }, uNearer: { value: nearer } },
    transparent: true,
    depthWrite: false,
    blending,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = 5
  let count = 0
  return {
    points,
    clear: () => {
      count = 0
    },
    push: (x, up, y, across, rgb, alpha) => {
      if (count >= capacity || alpha <= 0.01) return
      position[count * 3] = x
      position[count * 3 + 1] = up
      position[count * 3 + 2] = y
      size[count] = across
      tint[count * 4] = rgb[0]
      tint[count * 4 + 1] = rgb[1]
      tint[count * 4 + 2] = rgb[2]
      tint[count * 4 + 3] = alpha
      count++
    },
    commit: (pixels) => {
      const uniform = material.uniforms.uPixels
      if (uniform) uniform.value = pixels
      geometry.setDrawRange(0, count)
      positionAttr.needsUpdate = true
      sizeAttr.needsUpdate = true
      tintAttr.needsUpdate = true
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}
