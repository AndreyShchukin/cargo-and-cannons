import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { BEDS, type Arch } from '../../data/aimGames.ts'
import { colOf, neighboursOf, POINTS, rowOf, SIZE } from '../../engine/games/alquerque.ts'
import { MILL_LINES, MILL_POINTS, millPlace } from '../../engine/games/mill.ts'
import { ARM, HOME, isCastle, pachisiSquare, RING } from '../../engine/games/pachisi.ts'
import {
  isArmEnd,
  isMiddle,
  isToll,
  PATOLLI_ARM,
  PATOLLI_RING,
  patolliSquare,
} from '../../engine/games/patolli.ts'
import { RIMAU_LINES, RIMAU_POINTS, rimauPlace } from '../../engine/games/rimau.ts'
import { isCamp, TABLUT_SIZE, TABLUT_SQUARES, THRONE } from '../../engine/games/tablut.ts'
import { createRng } from '../../engine/rng.ts'

type Paint = (pen: CanvasRenderingContext2D, width: number, height: number) => void

export const painted = (width: number, height: number, paint: Paint): CanvasTexture => {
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

const numeral = (
  pen: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  ink = '#3a200e',
) => {
  pen.font = `600 ${size}px Georgia, serif`
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillStyle = ink
  pen.fillText(text, x, y)
}

/** The shovegroat board: polished oak, scored across, with the worth of each strip at both sides. */
export const shoveTexture = (halfWidth: number, halfLength: number): CanvasTexture =>
  painted(512, 1024, (pen, width, height) => {
    pen.fillStyle = '#a87443'
    pen.fillRect(0, 0, width, height)
    grain(pen, { x: 0, y: 0, w: width, h: height }, 23, 0.26)
    const across = width / (2 * halfWidth)
    const along = height / (2 * halfLength)
    for (const { from, to, points } of BEDS) {
      for (const side of [-1, 1]) {
        const top = height / 2 + side * from * along
        const bottom = height / 2 + side * to * along
        pen.fillStyle = `rgba(240,195,90,${points * 0.07})`
        pen.fillRect(0, Math.min(top, bottom), width, Math.abs(bottom - top))
        pen.fillStyle = '#3a200e'
        pen.fillRect(0, bottom - 3, width, 6)
        if (from === 0 && side > 0) continue
        const middle = from === 0 ? height / 2 : (top + bottom) / 2
        for (const x of [0.2, 2 * halfWidth - 0.2])
          numeral(pen, String(points), x * across, middle, 46)
      }
    }
    pen.strokeStyle = '#3a200e'
    pen.lineWidth = 8
    pen.strokeRect(4, 4, width - 8, height - 8)
  })

/** The green-grey cloth a ball rolls on. */
export const clothTexture = (): CanvasTexture =>
  painted(512, 512, (pen, size) => {
    const random = createRng(77)
    pen.fillStyle = '#59603c'
    pen.fillRect(0, 0, size, size)
    for (let i = 0; i < 9000; i++) {
      pen.fillStyle = random() < 0.5 ? 'rgba(20,24,8,0.16)' : 'rgba(220,214,160,0.09)'
      pen.fillRect(random() * size, random() * size, 2, 2)
    }
  })

/** The numbers above the gates, on one strip of pale wood. */
export const gateTexture = (width: number, arches: readonly Arch[]): CanvasTexture =>
  painted(2048, 150, (pen, wide, high) => {
    pen.fillStyle = '#d3b27c'
    pen.fillRect(0, 0, wide, high)
    grain(pen, { x: 0, y: 0, w: wide, h: high }, 31, 0.2)
    for (const { x, points } of arches)
      numeral(pen, String(points), ((x + width / 2) / width) * wide, high / 2 + 6, 118)
  })

/** One side of a bone die. */
export const pipTexture = (value: number): CanvasTexture =>
  painted(128, 128, (pen, size) => {
    pen.fillStyle = '#e8dabb'
    pen.fillRect(0, 0, size, size)
    pen.fillStyle = '#2a170b'
    const low = size * 0.26
    const high = size * 0.74
    const middle = size / 2
    const spots: [number, number][] = []
    if (value % 2 === 1) spots.push([middle, middle])
    if (value > 1) spots.push([low, low], [high, high])
    if (value > 3) spots.push([low, high], [high, low])
    if (value === 6) spots.push([low, middle], [high, middle])
    for (const [x, y] of spots) {
      pen.beginPath()
      pen.arc(x, y, size * 0.09, 0, Math.PI * 2)
      pen.fill()
    }
  })

/** Where the rooms of the sevens board lie, in the units of the table. */
export const roomSpot = (room: number): { x: number; z: number } => {
  const place = ROOM_RING.indexOf(room)
  if (place < 0) return { x: 0, z: 0 }
  const angle = (place / ROOM_RING.length) * Math.PI * 2
  return { x: Math.sin(angle) * 1.66, z: -Math.cos(angle) * 1.66 }
}

/** Rooms round the seven, clockwise from the far side: the king's twelve there, the pig's two here. */
const ROOM_RING = [12, 3, 4, 5, 6, 2, 8, 9, 10, 11]

export const SEVENS_SPAN = 4.7

/** The sevens board: painted rounds on red-brown wood, the seven in the middle. */
export const sevensTexture = (): CanvasTexture =>
  painted(1024, 1024, (pen, size) => {
    pen.fillStyle = '#7d4a2a'
    pen.fillRect(0, 0, size, size)
    grain(pen, { x: 0, y: 0, w: size, h: size }, 55, 0.3)
    const unit = size / SEVENS_SPAN
    const round = (x: number, z: number, radius: number, fill: string) => {
      pen.beginPath()
      pen.arc(size / 2 + x * unit, size / 2 + z * unit, radius * unit, 0, Math.PI * 2)
      pen.fillStyle = fill
      pen.fill()
      pen.lineWidth = 7
      pen.strokeStyle = '#3a200e'
      pen.stroke()
    }
    pen.lineWidth = 10
    pen.strokeStyle = '#3a200e'
    pen.strokeRect(14, 14, size - 28, size - 28)
    round(0, 0, 0.72, '#d9a94e')
    numeral(pen, '7', size / 2, size / 2 - 0.42 * unit, 84)
    for (const room of ROOM_RING) {
      const { x, z } = roomSpot(room)
      const isGreat = room === 12 || room === 2
      round(x, z, 0.5, isGreat ? '#d9a94e' : room === 4 ? '#8c8a72' : '#d3b27c')
      numeral(pen, String(room), size / 2 + x * unit, size / 2 + (z - 0.27) * unit, 62)
    }
  })

/** A small number that floats over a pile; `write` changes it. */
export const createTally = (): { texture: CanvasTexture; write: (text: string) => void } => {
  const texture = painted(64, 64, () => undefined)
  const canvas = texture.image as HTMLCanvasElement
  return {
    texture,
    write: (text) => {
      const pen = canvas.getContext('2d')
      if (!pen) return
      pen.clearRect(0, 0, 64, 64)
      if (text) {
        pen.fillStyle = 'rgba(28,16,8,0.85)'
        pen.beginPath()
        pen.arc(32, 32, 28, 0, Math.PI * 2)
        pen.fill()
        numeral(pen, text, 32, 35, 36, '#f6e7c1')
      }
      texture.needsUpdate = true
    },
  }
}

/** Steps between the lines of the mill board, and its width with the margins. */
export const MILL_STEP = 0.8
export const MILL_SPAN = 6 * MILL_STEP + 1

/** The mill board: three squares cut into grey-brown wood. */
export const millTexture = (): CanvasTexture =>
  painted(1024, 1024, (pen, size) => {
    pen.fillStyle = '#9c7a4f'
    pen.fillRect(0, 0, size, size)
    grain(pen, { x: 0, y: 0, w: size, h: size }, 19, 0.32)
    const unit = size / MILL_SPAN
    const at = (point: number): [number, number] => {
      const { col, row } = millPlace(point)
      return [size / 2 + (col - 3) * MILL_STEP * unit, size / 2 + (row - 3) * MILL_STEP * unit]
    }
    pen.strokeStyle = '#33200f'
    pen.lineWidth = 6
    pen.strokeRect(20, 20, size - 40, size - 40)
    pen.lineCap = 'round'
    for (const [width, ink] of [
      [19, 'rgba(60,32,12,0.3)'],
      [8, '#33200f'],
    ] as const) {
      pen.lineWidth = width
      pen.strokeStyle = ink
      pen.beginPath()
      for (const [first, , last] of MILL_LINES) {
        pen.moveTo(...at(first))
        pen.lineTo(...at(last))
      }
      pen.stroke()
    }
    for (let point = 0; point < MILL_POINTS; point++) {
      pen.fillStyle = '#33200f'
      pen.beginPath()
      pen.arc(...at(point), 17, 0, Math.PI * 2)
      pen.fill()
    }
  })

export const TABLUT_STEP = 0.63
export const TABLUT_SPAN = TABLUT_SIZE * TABLUT_STEP + 0.36

/** The tablut board: carved squares, the camps darker, a knot on the throne. */
export const tablutTexture = (): CanvasTexture =>
  painted(1024, 1024, (pen, size) => {
    pen.fillStyle = '#7a5230'
    pen.fillRect(0, 0, size, size)
    const unit = size / TABLUT_SPAN
    const side = TABLUT_STEP * unit
    const edge = (size - TABLUT_SIZE * side) / 2
    for (let square = 0; square < TABLUT_SQUARES; square++) {
      const x = edge + (square % TABLUT_SIZE) * side
      const y = edge + Math.floor(square / TABLUT_SIZE) * side
      pen.fillStyle = isCamp(square) ? '#80583a' : square === THRONE ? '#d9a94e' : '#c39a62'
      pen.fillRect(x, y, side, side)
      pen.strokeStyle = '#3a200e'
      pen.lineWidth = 5
      pen.strokeRect(x, y, side, side)
      if (!isCamp(square)) continue
      pen.lineWidth = 3
      pen.strokeStyle = 'rgba(40,20,8,0.6)'
      pen.beginPath()
      pen.moveTo(x + 14, y + 14)
      pen.lineTo(x + side - 14, y + side - 14)
      pen.moveTo(x + side - 14, y + 14)
      pen.lineTo(x + 14, y + side - 14)
      pen.stroke()
    }
    // Two crossed loops, the knot of northern carvers.
    pen.lineWidth = 6
    pen.strokeStyle = '#5a3212'
    for (const turn of [Math.PI / 4, -Math.PI / 4]) {
      pen.beginPath()
      pen.ellipse(size / 2, size / 2, side * 0.42, side * 0.18, turn, 0, Math.PI * 2)
      pen.stroke()
    }
    grain(pen, { x: 0, y: 0, w: size, h: size }, 77, 0.26)
  })

/** The trictrac board, in table units: twelve points a side, with a bar between the halves. */
export const TRICTRAC_STEP = 0.48
export const TRICTRAC_BAR = 0.52
export const TRICTRAC_WIDTH = 12 * TRICTRAC_STEP + TRICTRAC_BAR
export const TRICTRAC_LENGTH = 5.3

/** Middle of a column, counted from the player's left. */
export const columnX = (column: number): number =>
  (column - 5.5) * TRICTRAC_STEP + (column < 6 ? -TRICTRAC_BAR / 2 : TRICTRAC_BAR / 2)

/** Two tables of six long wedges at each side, dark and pale by turns. */
export const trictracTexture = (): CanvasTexture => {
  const unit = 160
  return painted(TRICTRAC_WIDTH * unit, TRICTRAC_LENGTH * unit, (pen, width, height) => {
    pen.fillStyle = '#5d3a20'
    pen.fillRect(0, 0, width, height)
    for (let column = 0; column < 12; column++) {
      const x = width / 2 + columnX(column) * unit
      const half = TRICTRAC_STEP * unit * 0.46
      for (const isFar of [true, false]) {
        pen.fillStyle = (column % 2 === 0) === isFar ? '#c8a067' : '#2f1b0e'
        pen.beginPath()
        pen.moveTo(x - half, isFar ? 0 : height)
        pen.lineTo(x + half, isFar ? 0 : height)
        pen.lineTo(x, isFar ? height * 0.42 : height * 0.58)
        pen.fill()
      }
    }
    pen.fillStyle = '#3f2412'
    pen.fillRect(width / 2 - (TRICTRAC_BAR / 2) * unit, 0, TRICTRAC_BAR * unit, height)
    grain(pen, { x: 0, y: 0, w: width, h: height }, 91, 0.3)
  })
}

/** Plain wood for a carved board; `color` is its ground. */
export const woodTexture = (color: string): CanvasTexture =>
  painted(1024, 512, (pen, width, height) => {
    pen.fillStyle = color
    pen.fillRect(0, 0, width, height)
    grain(pen, { x: 0, y: 0, w: width, h: height }, 63, 0.32)
  })

/** Side of a pachisi square, and the cloth from hem to hem. */
export const PACHISI_STEP = 0.56
export const PACHISI_SPAN = (2 * ARM + 3) * PACHISI_STEP + 0.24

/** The pachisi cross sewn on cloth: pale squares on brown, a stitched cross on each castle. */
export const pachisiTexture = (): CanvasTexture =>
  painted(1024, 1024, (pen, size) => {
    const unit = (size / PACHISI_SPAN) * PACHISI_STEP
    const hem = size * (0.12 / PACHISI_SPAN)
    const long = (2 * ARM + 3) * unit + 2 * hem
    const wide = 3 * unit + 2 * hem
    pen.clearRect(0, 0, size, size)
    pen.fillStyle = '#6b3a24'
    pen.fillRect((size - long) / 2, (size - wide) / 2, long, wide)
    pen.fillRect((size - wide) / 2, (size - long) / 2, wide, long)
    const cell = (x: number, z: number, fill: string, isCross: boolean) => {
      const left = size / 2 + (x - 0.5) * unit
      const top = size / 2 + (z - 0.5) * unit
      pen.fillStyle = fill
      pen.fillRect(left + 3, top + 3, unit - 6, unit - 6)
      if (!isCross) return
      pen.strokeStyle = '#6b3a24'
      pen.lineWidth = 7
      pen.beginPath()
      pen.moveTo(left + 16, top + 16)
      pen.lineTo(left + unit - 16, top + unit - 16)
      pen.moveTo(left + unit - 16, top + 16)
      pen.lineTo(left + 16, top + unit - 16)
      pen.stroke()
    }
    for (let step = 0; step < RING; step++) {
      const { x, z } = pachisiSquare('us', step)
      cell(x, z, isCastle(step) ? '#d9a94e' : '#d8c196', isCastle(step))
    }
    for (const side of ['us', 'them'] as const)
      for (let step = RING; step < HOME; step++) {
        const { x, z } = pachisiSquare(side, step)
        cell(x, z, side === 'us' ? '#ead8ae' : '#9a5a38', false)
      }
    const middle = 3 * unit
    pen.fillStyle = '#8a5230'
    pen.fillRect((size - middle) / 2 + 5, (size - middle) / 2 + 5, middle - 10, middle - 10)
    pen.strokeStyle = '#d9a94e'
    pen.lineWidth = 6
    pen.strokeRect((size - middle) / 2 + 18, (size - middle) / 2 + 18, middle - 36, middle - 36)
    // Weave: fine threads across, only where there is cloth.
    pen.globalCompositeOperation = 'source-atop'
    for (let i = 0; i < size; i += 4) {
      pen.fillStyle = i % 8 === 0 ? 'rgba(30,12,4,0.09)' : 'rgba(255,235,200,0.05)'
      pen.fillRect(0, i, size, 2)
      pen.fillRect(i, 0, 2, size)
    }
    pen.globalCompositeOperation = 'source-over'
  })

/** The tiger board, in table units; the mountains are drawn a little lower than the square. */
export const RIMAU_STEP = 0.84
export const RIMAU_WIDTH = 4 * RIMAU_STEP + 0.9
export const RIMAU_LENGTH = 7.2 * RIMAU_STEP + 0.9

export const rimauSpot = (point: number): { x: number; z: number } => {
  const { col, row } = rimauPlace(point)
  const beyond = Math.max(0, Math.abs(row) - 2)
  return {
    x: col * RIMAU_STEP * (beyond > 0 ? 0.8 : 1),
    z: Math.sign(row) * (Math.min(2, Math.abs(row)) + beyond * 0.8) * RIMAU_STEP,
  }
}

/** The square with its two mountains, cut into reddish wood. */
export const rimauTexture = (): CanvasTexture => {
  const unit = 170
  return painted(RIMAU_WIDTH * unit, RIMAU_LENGTH * unit, (pen, width, height) => {
    pen.fillStyle = '#a5713f'
    pen.fillRect(0, 0, width, height)
    grain(pen, { x: 0, y: 0, w: width, h: height }, 53, 0.3)
    const at = (point: number): [number, number] => {
      const { x, z } = rimauSpot(point)
      return [width / 2 + x * unit, height / 2 + z * unit]
    }
    pen.strokeStyle = '#38200f'
    pen.lineWidth = 6
    pen.strokeRect(18, 18, width - 36, height - 36)
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    for (const [wide, ink] of [
      [18, 'rgba(66,32,12,0.3)'],
      [7, '#38200f'],
    ] as const) {
      pen.lineWidth = wide
      pen.strokeStyle = ink
      pen.beginPath()
      for (const line of RIMAU_LINES)
        for (const [index, point] of line.entries())
          if (index === 0) pen.moveTo(...at(point))
          else pen.lineTo(...at(point))
      pen.stroke()
    }
    pen.fillStyle = '#38200f'
    for (let point = 0; point < RIMAU_POINTS; point++) {
      pen.beginPath()
      pen.arc(...at(point), 12, 0, Math.PI * 2)
      pen.fill()
    }
  })
}

/** A square of the patolli cross and the whole mat, in table units. */
export const PATOLLI_STEP = 0.66
export const PATOLLI_SPAN = 6.1

/** Where a square of the cross lies on the mat: the cross stands on two arms, like an X. */
export const patolliSpot = (side: 'us' | 'them', step: number): { x: number; z: number } => {
  const { x, z } = patolliSquare(side, step)
  return { x: (x - z) * Math.SQRT1_2 * PATOLLI_STEP, z: (x + z) * Math.SQRT1_2 * PATOLLI_STEP }
}

/** A reed mat with the cross painted in rubber: dark wedges take a bean, round ends give a throw. */
export const patolliTexture = (): CanvasTexture =>
  painted(1024, 1024, (pen, size) => {
    const unit = size / PATOLLI_SPAN
    pen.fillStyle = '#b39a62'
    pen.fillRect(0, 0, size, size)
    // Plaited reeds, over and under.
    const reed = 16
    for (let row = 0; row * reed < size; row++)
      for (let col = 0; col * reed < size; col++) {
        const isOver = (row + col) % 2 === 0
        pen.fillStyle = isOver ? 'rgba(255,236,178,0.16)' : 'rgba(70,46,14,0.2)'
        pen.fillRect(col * reed, row * reed, reed - 1, reed - 1)
      }
    pen.strokeStyle = '#6b4a22'
    pen.lineWidth = 16
    pen.strokeRect(8, 8, size - 16, size - 16)
    const side = PATOLLI_STEP * unit
    for (let step = 0; step < PATOLLI_RING; step++) {
      const { x, z } = patolliSpot('us', step)
      pen.save()
      pen.translate(size / 2 + x * unit, size / 2 + z * unit)
      // Turned so that a wedge or a round end looks out along its arm.
      pen.rotate(Math.PI / 4 + (Math.floor(step / (2 * PATOLLI_ARM + 1)) * Math.PI) / 2)
      const half = side / 2 - 2
      const isFirst = step % (2 * PATOLLI_ARM + 1) === PATOLLI_ARM
      pen.fillStyle = isMiddle(step) ? '#a5532f' : '#e6d6ab'
      pen.strokeStyle = '#33200f'
      pen.lineWidth = 6
      pen.beginPath()
      if (isArmEnd(step))
        pen.roundRect(
          -half,
          -half,
          2 * half,
          2 * half,
          isFirst ? [0, 0, half * 1.3, 0] : [0, 0, 0, half * 1.3],
        )
      else pen.rect(-half, -half, 2 * half, 2 * half)
      pen.fill()
      pen.stroke()
      if (isToll(step)) {
        pen.fillStyle = '#33200f'
        pen.beginPath()
        for (const way of [-1, 1]) {
          pen.moveTo(-half, way * half)
          pen.lineTo(half, way * half)
          pen.lineTo(0, way * half * 0.12)
        }
        pen.fill()
      }
      if (isArmEnd(step)) {
        pen.strokeStyle = '#4d6a2c'
        pen.lineWidth = 8
        pen.beginPath()
        pen.arc(0, 0, half * 0.42, 0.6, Math.PI * 2)
        pen.stroke()
      }
      pen.restore()
    }
  })
