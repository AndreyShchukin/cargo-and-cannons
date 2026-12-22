import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { colOf, neighboursOf, POINTS, rowOf, SIZE } from '../../engine/games/alquerque.ts'
import { createRng } from '../../engine/rng.ts'

type Paint = (pen: CanvasRenderingContext2D, width: number, height: number) => void

const painted = (width: number, height: number, paint: Paint): CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')
  if (pen) paint(pen, width, height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** Fine wavering streaks along x, as on a sawn board. */
const grain = (
  pen: CanvasRenderingContext2D,
  box: { x: number; y: number; w: number; h: number },
  seed: number,
  strength: number,
) => {
  const random = createRng(seed)
  pen.save()
  pen.beginPath()
  pen.rect(box.x, box.y, box.w, box.h)
  pen.clip()
  const streaks = Math.round(box.h / 3)
  for (let i = 0; i < streaks; i++) {
    const y = box.y + random() * box.h
    const sway = (random() - 0.5) * 14
    pen.strokeStyle =
      random() < 0.65
        ? `rgba(28,12,2,${strength * random()})`
        : `rgba(255,214,150,${strength * 0.5 * random()})`
    pen.lineWidth = 0.6 + random() * 2
    pen.beginPath()
    pen.moveTo(box.x, y)
    pen.bezierCurveTo(
      box.x + box.w * 0.3,
      y + sway,
      box.x + box.w * 0.6,
      y - sway,
      box.x + box.w,
      y + sway * 0.4,
    )
    pen.stroke()
  }
  pen.restore()
}

/** The tavern table: old planks with dark seams, knife marks and rings left by mugs. */
export const tableTexture = (): CanvasTexture => {
  const texture = painted(1024, 1024, (pen, width, height) => {
    const random = createRng(41)
    const planks = 6
    const deep = height / planks
    for (let i = 0; i < planks; i++) {
      const light = 25 + random() * 6
      pen.fillStyle = `hsl(26 48% ${light}%)`
      pen.fillRect(0, i * deep, width, deep)
      grain(pen, { x: 0, y: i * deep, w: width, h: deep }, 100 + i, 0.4)
      pen.fillStyle = 'rgba(12,5,0,0.8)'
      pen.fillRect(0, i * deep - 2, width, 4)
    }
    for (let i = 0; i < 7; i++) {
      pen.strokeStyle = `rgba(20,8,0,${0.15 + random() * 0.2})`
      pen.lineWidth = 3 + random() * 3
      pen.beginPath()
      pen.arc(
        random() * width,
        random() * height,
        34 + random() * 8,
        random() * 3,
        4 + random() * 3,
      )
      pen.stroke()
    }
    for (let i = 0; i < 24; i++) {
      const x = random() * width
      const y = random() * height
      pen.strokeStyle = 'rgba(15,6,0,0.45)'
      pen.lineWidth = 1.5
      pen.beginPath()
      pen.moveTo(x, y)
      pen.lineTo(x + (random() - 0.5) * 90, y + (random() - 0.5) * 60)
      pen.stroke()
    }
  })
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  return texture
}

/** Width of the board in steps between points: four steps and a margin all round. */
export const BOARD_SPAN = SIZE - 1 + 1.3

/** The alquerque board: pale wood with the lines burnt into it. */
export const alquerqueTexture = (): CanvasTexture =>
  painted(1024, 1024, (pen, size) => {
    pen.fillStyle = '#b88a55'
    pen.fillRect(0, 0, size, size)
    grain(pen, { x: 0, y: 0, w: size, h: size }, 7, 0.28)
    const step = size / BOARD_SPAN
    const at = (point: number): [number, number] => [
      size / 2 + (colOf(point) - 2) * step,
      size / 2 + (rowOf(point) - 2) * step,
    ]
    const edge = step * 0.16
    pen.strokeStyle = '#3a200e'
    pen.lineWidth = 7
    pen.strokeRect(edge, edge, size - 2 * edge, size - 2 * edge)
    pen.lineWidth = 2.5
    pen.strokeRect(edge + 11, edge + 11, size - 2 * edge - 22, size - 2 * edge - 22)
    pen.lineCap = 'round'
    // A soft scorched halo first, the crisp line over it.
    for (const [width, ink] of [
      [17, 'rgba(70,34,10,0.28)'],
      [7, '#3a200e'],
    ] as const) {
      pen.lineWidth = width
      pen.strokeStyle = ink
      pen.beginPath()
      for (let point = 0; point < POINTS; point++) {
        for (const next of neighboursOf(point)) {
          if (next < point) continue
          pen.moveTo(...at(point))
          pen.lineTo(...at(next))
        }
      }
      pen.stroke()
    }
    for (let point = 0; point < POINTS; point++) {
      pen.fillStyle = '#3a200e'
      pen.beginPath()
      pen.arc(...at(point), 13, 0, Math.PI * 2)
      pen.fill()
    }
  })

/** The hall behind the rival, out of focus: planks, a shelf of jugs, two lanterns. */
export const hallTexture = (): CanvasTexture =>
  painted(1024, 512, (pen, width, height) => {
    const random = createRng(1601)
    pen.fillStyle = '#1c1009'
    pen.fillRect(0, 0, width, height)
    for (let x = 0; x < width; x += 74) {
      pen.fillStyle = `rgba(92,54,28,${0.3 + random() * 0.2})`
      pen.fillRect(x + 3, 0, 68, height)
    }
    pen.fillStyle = '#120a05'
    pen.fillRect(0, 40, width, 26)
    pen.fillStyle = '#4a2c16'
    pen.fillRect(90, 246, 300, 12)
    pen.fillRect(650, 226, 290, 12)
    for (const [start, base] of [
      [110, 246],
      [670, 226],
    ] as const) {
      for (let i = 0; i < 7; i++) {
        const high = 26 + random() * 34
        pen.fillStyle =
          ['#6b4a2a', '#4f5238', '#6d3d28', '#48575c'][Math.floor(random() * 4)] ?? '#6b4a2a'
        pen.beginPath()
        pen.roundRect(start + i * 38, base - high, 24, high, 8)
        pen.fill()
      }
    }
    for (const [x, y] of [
      [210, 150],
      [846, 136],
    ] as const) {
      const glow = pen.createRadialGradient(x, y, 4, x, y, 190)
      glow.addColorStop(0, 'rgba(255,205,120,0.95)')
      glow.addColorStop(0.12, 'rgba(240,160,70,0.5)')
      glow.addColorStop(1, 'rgba(200,110,40,0)')
      pen.fillStyle = glow
      pen.fillRect(x - 190, y - 190, 380, 380)
    }
    // Drawn small and stretched back, everything loses its edges like a far wall in candlelight.
    const small = document.createElement('canvas')
    small.width = 128
    small.height = 64
    small.getContext('2d')?.drawImage(pen.canvas, 0, 0, 128, 64)
    pen.imageSmoothingQuality = 'high'
    pen.drawImage(small, 0, 0, width, height)
  })
