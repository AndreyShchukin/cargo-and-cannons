import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { BEAM_SEA, type WaveKind } from '../../../data/stormGame.ts'
import type { Wave } from '../../../engine/stormGame.ts'
import { clamp01, smooth } from './stageKit.ts'

/** The great waves of the storm: hills of water with foam along the crest, and how a ship rides over them. */

/** How high each stands, how far its face and its back reach, and how long it lies across the sea, in yards. */
export const WAVE_SHAPE = {
  breaker: { height: 19, face: 26, back: 70, across: 1000 },
  beam: { height: 23, face: 30, back: 75, across: 420 },
  giant: { height: 46, face: 62, back: 130, across: 900 },
} as const satisfies Record<WaveKind, { height: number; face: number; back: number; across: number }>

/** Yards a second between the ship and a wave coming at her. */
export const CLOSING = 62
/** Half the ship's beam and a little more: the opening is drawn as wide as her sides need. */
const SIDES = 9

export const bearingOf = (wave: Wave): number =>
  wave.kind === 'beam' ? wave.side * BEAM_SEA.bearing : 0

/** Yards from the ship to the crest; below zero once it has gone by. */
export const offOf = (wave: Wave, time: number): number => (wave.at - time) * CLOSING

/** A wave sinks back into the sea astern, quickly enough not to stand between the ship and the eye behind her. */
const lifeOf = (off: number): number => 1 - smooth(4, 80, -off)

/** How the sea stands under the ship: its height, and its slope along the way the wave runs. */
export const swellUnder = (
  wave: Wave,
  time: number,
  y: number,
): { height: number; slope: number } => {
  const { height, face, back } = WAVE_SHAPE[wave.kind]
  const off = offOf(wave, time)
  const reach = off > 0 ? face : back
  const t = Math.abs(off) / reach
  if (t >= 1) return { height: 0, slope: 0 }
  const open =
    wave.kind === 'breaker'
      ? smooth(wave.half - 6, wave.half + SIDES + 6, Math.abs(y - wave.gap))
      : 1
  const tall = height * (0.1 + 0.9 * open) * lifeOf(off)
  return {
    height: tall * (1 - t * t * (3 - 2 * t)),
    slope: ((tall * 6 * t * (1 - t)) / reach) * Math.sign(off),
  }
}

const vertexShader = /* glsl */ `
  uniform float uHeight;
  uniform float uFace;
  uniform float uBack;
  uniform float uAcross;
  uniform float uCurl;
  uniform float uGap;
  uniform float uHalf;
  uniform float uTime;
  uniform float uSeed;
  varying float vRise;
  varying float vTall;
  varying float vFront;
  varying float vFar;
  varying vec2 vOn;
  varying vec3 vWorld;
  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float noise(float x) {
    float i = floor(x); float f = fract(x);
    return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
  }
  void main() {
    // Along the wave's run: -1 at the foot of its face, 0 on the crest, 1 at the foot of its back.
    float s = position.x * 2.0;
    float across = position.z * uAcross;
    float rise = 1.0 - smoothstep(0.0, 1.0, abs(s));
    float ragged = 0.86 + 0.2 * noise(across * 0.06 + uSeed + uTime * 0.7) + 0.08 * noise(across * 0.21 - uTime);
    float open = uHalf > 0.0 ? 0.08 + 0.92 * smoothstep(uHalf + 1.0, uHalf + 15.0, abs(across - uGap)) : 1.0;
    float ends = 1.0 - smoothstep(0.38, 0.5, abs(position.z));
    float tall = uHeight * ragged * open * ends;
    float x = s < 0.0 ? s * uFace : s * uBack;
    // The crest leans over its face.
    x -= uCurl * tall * rise * rise * rise;
    vec4 world = modelMatrix * vec4(x, rise * tall, across, 1.0);
    vec4 seen = viewMatrix * world;
    vRise = rise;
    vTall = open * ends;
    vFront = step(s, 0.02);
    vOn = vec2(s, across);
    vFar = -seen.z;
    vWorld = world.xyz;
    gl_Position = projectionMatrix * seen;
  }
`

const fragmentShader = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uSeed;
  uniform float uLight;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  uniform vec3 uMist;
  uniform vec2 uMistRange;
  uniform vec3 uSun;
  varying float vRise;
  varying float vTall;
  varying float vFront;
  varying float vFar;
  varying vec2 vOn;
  varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if (normal.y < 0.0) normal = -normal;
    float grain = noise(vec2(vOn.x * 9.0 + uTime * 1.6, vOn.y * 0.16 + uSeed));
    float fine = noise(vec2(vOn.x * 24.0 + uTime * 3.0, vOn.y * 0.5));
    float light = max(0.0, dot(normal, uSun));
    // Thin water near the top lets the sky through.
    vec3 colour = mix(uDeep, uShallow, 0.12 + light * 0.45 + vRise * vRise * 0.42 + (grain - 0.5) * 0.22);
    float crest = smoothstep(0.8, 0.97, vRise + (grain - 0.5) * 0.24);
    // Foam torn off the crest runs down the face in streaks.
    float streak = vFront * smoothstep(0.62, 0.85, noise(vec2(vOn.y * 0.34 + uSeed, vOn.x * 2.0 + uTime * 0.9))) * smoothstep(0.15, 0.85, vRise);
    float foot = vFront * smoothstep(0.02, 0.09, vRise) * (1.0 - smoothstep(0.1, 0.24, vRise)) * fine;
    colour = mix(colour, uFoam, clamp(crest * (0.7 + fine * 0.3) + streak * 0.5 + foot * 0.6, 0.0, 1.0) * smoothstep(0.1, 0.5, vTall));
    colour *= uLight;
    colour = mix(colour, uMist, smoothstep(uMistRange.x, uMistRange.y, vFar));
    gl_FragColor = vec4(colour, smoothstep(0.0, 0.1, vRise * vTall));
    #include <colorspace_fragment>
  }
`

export type SeaColours = {
  deep: string
  shallow: string
  foam: string
  mist: { colour: string; near: number; far: number }
}

export const createWaveHill = (colours: SeaColours, sun: Vector3) => {
  const geometry = new PlaneGeometry(1, 1, 30, 150).rotateX(-Math.PI / 2)
  const uniforms = {
    uHeight: { value: 1 },
    uFace: { value: 1 },
    uBack: { value: 1 },
    uAcross: { value: 1 },
    uCurl: { value: 0 },
    uGap: { value: 0 },
    uHalf: { value: 0 },
    uTime: { value: 0 },
    uSeed: { value: 0 },
    uLight: { value: 1 },
    uDeep: { value: new Color(colours.deep) },
    uShallow: { value: new Color(colours.shallow) },
    uFoam: { value: new Color(colours.foam) },
    uMist: { value: new Color(colours.mist.colour) },
    uMistRange: { value: { x: colours.mist.near, y: colours.mist.far } },
    uSun: { value: sun.clone().normalize() },
  }
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    side: DoubleSide,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return {
    mesh,
    hide: () => {
      mesh.visible = false
    },
    /** Puts the wave where it stands this moment about a ship at (x, y). */
    show: (wave: Wave, time: number, ship: { x: number; y: number }, light: number) => {
      const off = offOf(wave, time)
      const life = lifeOf(off)
      mesh.visible = life > 0.01
      if (!mesh.visible) return
      const shape = WAVE_SHAPE[wave.kind]
      const bearing = bearingOf(wave)
      // Breakers and giants lie across the whole sea; a beam sea runs at the ship herself.
      const middle = wave.kind === 'beam' ? ship.y : 0
      mesh.position.set(
        ship.x + Math.cos(bearing) * off,
        0.05,
        middle + Math.sin(bearing) * off,
      )
      mesh.rotation.y = -bearing
      uniforms.uHeight.value = shape.height * life * clamp01((wave.at - time) / -9 + 1.45)
      uniforms.uFace.value = shape.face
      uniforms.uBack.value = shape.back
      uniforms.uAcross.value = shape.across
      uniforms.uCurl.value = wave.kind === 'giant' ? 0.2 : 0.42
      uniforms.uGap.value = wave.kind === 'breaker' ? wave.gap : 0
      uniforms.uHalf.value = wave.kind === 'breaker' ? wave.half : 0
      uniforms.uTime.value = time
      uniforms.uSeed.value = wave.id * 13.7
      uniforms.uLight.value = light
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}
