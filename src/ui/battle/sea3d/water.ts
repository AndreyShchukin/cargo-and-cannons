import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three'

/**
 * The sea: one big flat sheet that follows the camera, painted by a small
 * shader in the map's muted slate-green. Swell bands roll downwind, darker
 * troughs drift under them and foam flecks catch on the crests. It works in
 * sea coordinates, so the water stays put as the camera slides over it.
 */
/** How the sea is coloured, and the mist it fades into: none for a clear day. */
export type SeaMood = {
  deep: string
  shallow: string
  foam: string
  mist?: { colour: string; near: number; far: number }
  /** A short steep sea, lit and shaded wave by wave, for a view from low over the water. */
  isRough?: boolean
}

const CLEAR_DAY: SeaMood = { deep: '#3f5f5f', shallow: '#7f9a90', foam: '#f1ead6' }

export type Water = {
  mesh: Mesh
  update: (centreX: number, centreY: number, time: number, wind: number) => void
  dispose: () => void
}

/** Big enough to fill the widest screen at the farthest zoom the battle uses. */
const SIZE = 6000

const vertexShader = /* glsl */ `
  varying vec2 vSea;
  varying float vFar;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vSea = world.xz;
    vec4 seen = viewMatrix * world;
    vFar = -seen.z;
    gl_Position = projectionMatrix * seen;
  }
`

const fragmentShader = /* glsl */ `
  precision mediump float;
  varying vec2 vSea;
  uniform float uTime;
  uniform vec2 uWind;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  uniform vec3 uMist;
  uniform vec2 uMistRange;
  uniform float uRough;
  varying float vFar;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  // The height of a short steep sea: three trains of waves crossing, broken up by noise.
  float sea(vec2 p) {
    vec2 across = vec2(-uWind.y, uWind.x);
    float a = dot(p, uWind);
    float b = dot(p, across);
    float bend = noise(p * 0.018) * 7.0;
    float h = sin(a * 0.13 - uTime * 1.5 + bend) * 0.5;
    h += sin(a * 0.21 + b * 0.12 - uTime * 2.0 + bend * 1.6) * 0.3;
    h += (noise(vec2(a * 0.16 - uTime * 1.1, b * 0.09)) - 0.5) * 1.1;
    h += (noise(vec2(a * 0.42 - uTime * 1.6, b * 0.3)) - 0.5) * 0.4;
    return h;
  }

  vec3 roughSea(float body) {
    float h = sea(vSea);
    vec2 slope = vec2(sea(vSea + vec2(2.5, 0.0)) - h, sea(vSea + vec2(0.0, 2.5)) - h);
    // Far off the waves are smaller than a pixel: let them melt into one tone.
    float clear = 1.0 - smoothstep(180.0, 520.0, vFar);
    float light = dot(slope, normalize(vec2(-0.8, -0.6))) * clear;
    vec3 colour = mix(uDeep, uShallow, 0.22 + body * 0.35 + h * 0.16 * clear);
    colour += uShallow * light * 0.55;
    float crest = smoothstep(0.45, 1.15, h) * (0.35 + 0.65 * noise(vSea * 0.5 + uTime * 0.3)) * noise(vSea * 0.17);
    return mix(colour, uFoam, crest * 0.85 * clear);
  }

  void main() {
    vec2 across = vec2(-uWind.y, uWind.x);
    // Coordinates that drift downwind, so the whole sea seems to run with the wind.
    vec2 p = vSea - uWind * uTime * 9.0;
    float along = dot(p, uWind);
    float side = dot(p, across);

    // Broad patches of deeper and lighter water.
    float body = noise(p * 0.004) * 0.6 + noise(p * 0.011 + 3.7) * 0.4;
    // Swell: long bands square to the wind, bent a little so they never look ruled.
    float bend = noise(vec2(side * 0.006, along * 0.002)) * 6.0;
    float swell = sin(along * 0.1 + bend) * 0.5 + 0.5;
    float ripple = noise(vec2(along * 0.09, side * 0.03) + uTime * 0.15);

    vec3 colour = mix(uDeep, uShallow, body * 0.75 + swell * 0.18);
    colour *= 0.95 + ripple * 0.08;

    // Thin broken crests on the swell, like the strokes of an engraver's sea.
    float line = smoothstep(0.95, 0.99, swell) * (1.0 - smoothstep(0.99, 1.0, swell));
    float broken = smoothstep(0.45, 0.75, noise(vec2(side * 0.03, along * 0.01) + 5.0));
    colour = mix(colour, uFoam, line * broken * 0.2);
    // A faint glint here and there.
    float glint = smoothstep(0.86, 0.97, noise(p * 0.06 + uTime * 0.3));
    colour = mix(colour, uFoam, glint * 0.12);

    if (uRough > 0.5) colour = roughSea(body);
    colour = mix(colour, uMist, smoothstep(uMistRange.x, uMistRange.y, vFar));
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`

export const createWater = (mood: SeaMood = CLEAR_DAY): Water => {
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uWind: { value: new Vector2(1, 0) },
      uDeep: { value: new Color(mood.deep) },
      uShallow: { value: new Color(mood.shallow) },
      uFoam: { value: new Color(mood.foam) },
      uMist: { value: new Color(mood.mist?.colour ?? mood.deep) },
      uRough: { value: mood.isRough ? 1 : 0 },
      uMistRange: { value: new Vector2(mood.mist?.near ?? 30000, mood.mist?.far ?? 60000) },
    },
  })
  const geometry = new PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2)
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = 0
  return {
    mesh,
    update: (centreX, centreY, time, wind) => {
      // The sheet moves with the camera in coarse steps; the shader keeps the pattern fixed to the sea.
      mesh.position.set(Math.round(centreX / 100) * 100, 0, Math.round(centreY / 100) * 100)
      const uniforms = material.uniforms
      if (uniforms.uTime) uniforms.uTime.value = time
      if (uniforms.uWind) (uniforms.uWind.value as Vector2).set(Math.cos(wind), Math.sin(wind))
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}
