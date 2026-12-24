import { Color, type PerspectiveCamera, Vector3, type WebGLRenderer } from 'three'

/** Small things both 3D adventures are drawn with. */

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))

export const smooth = (from: number, to: number, v: number): number => {
  const t = clamp01((v - from) / (to - from))
  return t * t * (3 - 2 * t)
}

export const hash = (n: number): number => {
  const h = Math.sin(n * 12.9898) * 43758.5453
  return h - Math.floor(h)
}

/** Even noise over the ground, 0 to 1. */
export const noise = (x: number, y: number): number => {
  const [ix, iy] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [x - ix, y - iy]
  const at = (i: number, j: number) => hash(i * 1.7 + j * 57.3)
  const [ux, uy] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)]
  const near = at(ix, iy) * (1 - ux) + at(ix + 1, iy) * ux
  const far = at(ix, iy + 1) * (1 - ux) + at(ix + 1, iy + 1) * ux
  return near * (1 - uy) + far * uy
}

export const mixed = (a: string, b: string, t: number): Color =>
  new Color(a).lerp(new Color(b), clamp01(t))

/** Frames slower than about 30 a second, many in a row, step the resolution down. */
export const createPacer = () => {
  let cap = Number.POSITIVE_INFINITY
  let slow = 0
  let last = 0
  return (renderer: WebGLRenderer, width: number, height: number, ratio: number): void => {
    const now = performance.now()
    const interval = now - last
    last = now
    if (interval > 34 && interval < 500) slow++
    else slow = Math.max(0, slow - 2)
    if (slow > 45) {
      cap = Math.max(1, Math.min(cap, ratio) - 0.4)
      slow = 0
    }
    renderer.setPixelRatio(Math.min(ratio, cap))
    renderer.setSize(width, height, false)
  }
}

export type Pen = ReturnType<typeof createPen>

/** The flat canvas over the scene: marks at places in it. */
export const createPen = (overlay: HTMLCanvasElement, camera: PerspectiveCamera) => {
  const ctx = overlay.getContext('2d')
  const point = new Vector3()
  let size = { width: 1, height: 1 }

  const project = (x: number, up: number, y: number): { x: number; y: number } | undefined => {
    point.set(x, up, y).applyMatrix4(camera.matrixWorldInverse)
    if (point.z > -1) return undefined
    point.applyMatrix4(camera.projectionMatrix)
    return { x: ((point.x + 1) / 2) * size.width, y: ((1 - point.y) / 2) * size.height }
  }

  return {
    /** Wipes the canvas; false when there is nothing to draw on. */
    begin: (width: number, height: number, ratio: number): boolean => {
      if (!ctx) return false
      size = { width, height }
      const w = Math.round(width * ratio)
      const h = Math.round(height * ratio)
      if (overlay.width !== w) overlay.width = w
      if (overlay.height !== h) overlay.height = h
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      return true
    },
    project,
    /** A closed shape laid through places in the scene. */
    shape: (
      points: readonly { x: number; up: number; y: number }[],
      {
        fill,
        line,
        width = 2,
        dash,
      }: { fill?: string; line?: string; width?: number; dash?: number[] },
    ) => {
      if (!ctx) return
      ctx.beginPath()
      for (const [i, p] of points.entries()) {
        const at = project(p.x, p.up, p.y)
        if (!at) return
        if (i === 0) ctx.moveTo(at.x, at.y)
        else ctx.lineTo(at.x, at.y)
      }
      ctx.closePath()
      if (fill) {
        ctx.fillStyle = fill
        ctx.fill()
      }
      if (line) {
        ctx.setLineDash(dash ?? [])
        ctx.strokeStyle = line
        ctx.lineWidth = width
        ctx.stroke()
        ctx.setLineDash([])
      }
    },
    /** A small lozenge over a thing worth fetching. */
    lozenge: (at: { x: number; y: number }, size: number, colour: string) => {
      if (!ctx) return
      ctx.beginPath()
      ctx.moveTo(at.x, at.y - size)
      ctx.lineTo(at.x + size * 0.7, at.y)
      ctx.lineTo(at.x, at.y + size)
      ctx.lineTo(at.x - size * 0.7, at.y)
      ctx.closePath()
      ctx.fillStyle = colour
      ctx.fill()
      ctx.strokeStyle = 'rgba(29, 26, 23, 0.8)'
      ctx.lineWidth = 1.4
      ctx.stroke()
    },
    /** A ring that fills up as a thing gets done. */
    ring: (at: { x: number; y: number }, radius: number, share: number, colour: string) => {
      if (!ctx) return
      ctx.lineWidth = 5
      ctx.strokeStyle = 'rgba(29, 26, 23, 0.55)'
      ctx.beginPath()
      ctx.arc(at.x, at.y, radius, 0, Math.PI * 2)
      ctx.stroke()
      ctx.lineWidth = 3.4
      ctx.strokeStyle = colour
      ctx.beginPath()
      ctx.arc(at.x, at.y, radius, -Math.PI / 2, -Math.PI / 2 + clamp01(share) * Math.PI * 2)
      ctx.stroke()
    },
    /** A mark of danger: an exclamation in a dark disc. */
    alarm: (at: { x: number; y: number }) => {
      if (!ctx) return
      ctx.fillStyle = '#8a3a1e'
      ctx.strokeStyle = '#f6ecd2'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(at.x, at.y, 14, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#f6ecd2'
      ctx.font = 'bold 19px serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('!', at.x, at.y + 1)
    },
    /** An arrow at the edge of the screen towards a place out of sight; a mark over it when it is in sight. */
    pointer: (x: number, up: number, y: number, colour: string) => {
      if (!ctx) return
      const at = project(x, up, y)
      const margin = 34
      const top = Math.min(130, size.height * 0.3)
      const inside =
        at &&
        at.x > margin &&
        at.x < size.width - margin &&
        at.y > top &&
        at.y < size.height - margin
      if (inside) return
      const middle = { x: size.width / 2, y: size.height / 2 }
      const seen = at ?? { x: middle.x, y: size.height * 2 }
      const dx = seen.x - middle.x
      const dy = seen.y - middle.y
      const k = Math.min(
        (size.width / 2 - margin) / Math.max(1, Math.abs(dx)),
        (dy > 0 ? size.height / 2 - margin : size.height / 2 - top) / Math.max(1, Math.abs(dy)),
      )
      ctx.save()
      ctx.translate(middle.x + dx * k, middle.y + dy * k)
      ctx.rotate(Math.atan2(dy, dx))
      ctx.beginPath()
      ctx.moveTo(16, 0)
      ctx.lineTo(-9, -11)
      ctx.lineTo(-4, 0)
      ctx.lineTo(-9, 11)
      ctx.closePath()
      ctx.fillStyle = colour
      ctx.fill()
      ctx.strokeStyle = 'rgba(29, 26, 23, 0.8)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.restore()
    },
  }
}
