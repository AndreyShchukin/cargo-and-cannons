import type { CanvasTexture } from 'three'
import { isDragon, rankOfCard, suitOf, type KarutaSuit } from '../../engine/games/karuta.ts'
import { painted } from './textures.ts'

const WIDTH = 256
const HEIGHT = 384

const INKS = {
  swords: '#34506b',
  clubs: '#4d6a2c',
  cups: '#9b3b28',
  coins: '#a06d12',
} as const satisfies Record<KarutaSuit, string>

const DARK = '#2a1a10'
const PAPER = '#eee0bd'

/** Letters for the page, the horseman and the king. */
const COURT = { 10: 'П', 11: 'В', 12: 'К' } as const

type Pen = CanvasRenderingContext2D

/** One mark of the suit about the origin, `size` high. */
const drawMark = (pen: Pen, suit: KarutaSuit, size: number) => {
  const r = size / 2
  pen.fillStyle = INKS[suit]
  pen.strokeStyle = INKS[suit]
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  pen.lineWidth = size * 0.12
  pen.beginPath()
  if (suit === 'coins') {
    pen.arc(0, 0, r * 0.82, 0, Math.PI * 2)
    pen.fill()
    pen.strokeStyle = PAPER
    pen.lineWidth = size * 0.07
    pen.beginPath()
    pen.arc(0, 0, r * 0.5, 0, Math.PI * 2)
    pen.moveTo(0, -r * 0.5)
    pen.lineTo(0, r * 0.5)
    pen.moveTo(-r * 0.5, 0)
    pen.lineTo(r * 0.5, 0)
    pen.stroke()
  } else if (suit === 'cups') {
    pen.moveTo(-r * 0.65, -r * 0.85)
    pen.lineTo(r * 0.65, -r * 0.85)
    pen.quadraticCurveTo(r * 0.6, r * 0.15, 0, r * 0.2)
    pen.quadraticCurveTo(-r * 0.6, r * 0.15, -r * 0.65, -r * 0.85)
    pen.fill()
    pen.fillRect(-r * 0.1, r * 0.1, r * 0.2, r * 0.6)
    pen.fillRect(-r * 0.45, r * 0.65, r * 0.9, r * 0.22)
  } else if (suit === 'clubs') {
    pen.moveTo(-r * 0.2, r * 0.9)
    pen.lineTo(r * 0.2, r * 0.9)
    pen.lineTo(r * 0.38, -r * 0.7)
    pen.quadraticCurveTo(0, -r * 1.05, -r * 0.38, -r * 0.7)
    pen.fill()
    for (const [x, y] of [
      [0.42, -0.35],
      [-0.42, 0],
      [0.38, 0.3],
    ] as const) {
      pen.beginPath()
      pen.arc(x * r, y * r, r * 0.16, 0, Math.PI * 2)
      pen.fill()
    }
  } else {
    // A curved blade with its guard and grip.
    pen.moveTo(-r * 0.2, r * 0.45)
    pen.quadraticCurveTo(-r * 0.25, -r * 0.5, r * 0.45, -r * 0.95)
    pen.quadraticCurveTo(r * 0.2, -r * 0.3, r * 0.12, r * 0.45)
    pen.fill()
    pen.fillRect(-r * 0.45, r * 0.42, r * 0.85, r * 0.15)
    pen.fillRect(-r * 0.13, r * 0.5, r * 0.2, r * 0.42)
  }
}

/** Where the marks of a plain card go, in shares of its middle part. */
const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = (() => {
  const column = (x: number, count: number) =>
    Array.from(
      { length: count },
      (_, i) => [x, count === 1 ? 0 : -1 + (2 * i) / (count - 1)] as const,
    )
  return {
    2: column(0, 2),
    3: column(0, 3),
    4: [...column(-1, 2), ...column(1, 2)],
    5: [...column(-1, 2), ...column(1, 2), ...column(0, 1)],
    6: [...column(-1, 3), ...column(1, 3)],
    7: [...column(-1, 3), ...column(1, 3), ...column(0, 1)],
    8: [...column(-1, 4), ...column(1, 4)],
    9: [...column(-1, 4), ...column(1, 4), ...column(0, 1)],
  }
})()

/** A long dragon biting at the mark of its suit. */
const drawDragon = (pen: Pen, suit: KarutaSuit) => {
  const spine = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40
    return [Math.sin(t * Math.PI * 2.6 + 0.5) * (72 - t * 18), 128 - t * 235] as const
  })
  for (const [width, ink] of [
    [40, DARK],
    [31, INKS[suit]],
    [9, PAPER],
  ] as const) {
    pen.strokeStyle = ink
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    for (const [i, [x, y]] of spine.entries()) {
      const next = spine[i + 1]
      if (!next) continue
      pen.lineWidth = width * (0.35 + 0.65 * Math.min(1, i / 14))
      pen.beginPath()
      pen.moveTo(x, y)
      pen.lineTo(...next)
      pen.stroke()
    }
  }
  // Spikes along the back.
  pen.fillStyle = DARK
  for (let i = 6; i < spine.length - 3; i += 4) {
    const [x, y] = spine[i] ?? [0, 0]
    const [ax, ay] = spine[i + 1] ?? [0, 0]
    const length = Math.hypot(ax - x, ay - y) || 1
    const side = [(ay - y) / length, -(ax - x) / length] as const
    pen.beginPath()
    pen.moveTo(x + side[0] * 14, y + side[1] * 14)
    pen.lineTo(ax + side[0] * 30, ay + side[1] * 30)
    pen.lineTo(ax + side[0] * 14 + (ax - x), ay + side[1] * 14 + (ay - y))
    pen.fill()
  }
  const [headX, headY] = spine.at(-1) ?? [0, 0]
  pen.save()
  pen.translate(headX, headY)
  pen.strokeStyle = DARK
  pen.lineWidth = 5
  pen.fillStyle = INKS[suit]
  pen.beginPath()
  pen.ellipse(0, -4, 29, 23, -0.2, 0, Math.PI * 2)
  pen.fill()
  pen.stroke()
  // Horns, whiskers and an eye.
  pen.beginPath()
  pen.moveTo(-14, -22)
  pen.lineTo(-30, -44)
  pen.moveTo(8, -26)
  pen.lineTo(6, -50)
  pen.moveTo(24, 4)
  pen.quadraticCurveTo(46, 0, 50, -20)
  pen.moveTo(20, 12)
  pen.quadraticCurveTo(38, 22, 52, 14)
  pen.stroke()
  pen.fillStyle = PAPER
  pen.beginPath()
  pen.arc(6, -9, 7, 0, Math.PI * 2)
  pen.fill()
  pen.fillStyle = DARK
  pen.beginPath()
  pen.arc(8, -9, 3.5, 0, Math.PI * 2)
  pen.fill()
  pen.restore()
}

/** A figure in a wide cloak; the horseman has a horse's head before him, the king a crown. */
const drawCourt = (pen: Pen, suit: KarutaSuit, rank: number) => {
  pen.strokeStyle = DARK
  pen.lineWidth = 6
  pen.lineJoin = 'round'
  pen.fillStyle = INKS[suit]
  pen.beginPath()
  pen.moveTo(-26, -50)
  pen.lineTo(26, -50)
  pen.lineTo(76, 118)
  pen.lineTo(-76, 118)
  pen.closePath()
  pen.fill()
  pen.stroke()
  pen.fillStyle = '#d9a94e'
  pen.fillRect(-9, -44, 18, 160)
  pen.fillStyle = '#e8c9a0'
  pen.beginPath()
  pen.arc(0, -78, 30, 0, Math.PI * 2)
  pen.fill()
  pen.stroke()
  pen.fillStyle = DARK
  if (rank === 12) {
    pen.beginPath()
    for (const [i, [x, y]] of (
      [
        [-32, -96],
        [-38, -138],
        [-16, -116],
        [0, -146],
        [16, -116],
        [38, -138],
        [32, -96],
      ] as const
    ).entries())
      if (i === 0) pen.moveTo(x, y)
      else pen.lineTo(x, y)
    pen.closePath()
    pen.fillStyle = '#d9a94e'
    pen.fill()
    pen.stroke()
    pen.fillStyle = DARK
    pen.beginPath()
    pen.moveTo(-16, -62)
    pen.lineTo(16, -62)
    pen.lineTo(0, -34)
    pen.fill()
  } else {
    pen.beginPath()
    pen.ellipse(0, -104, 42, 11, 0, 0, Math.PI * 2)
    pen.fill()
    pen.beginPath()
    pen.arc(0, -106, 22, Math.PI, 0)
    pen.fill()
  }
  for (const x of [-10, 10]) {
    pen.beginPath()
    pen.arc(x, -80, 3.5, 0, Math.PI * 2)
    pen.fill()
  }
  if (rank === 11) {
    pen.fillStyle = '#8a5a34'
    pen.beginPath()
    pen.moveTo(-70, 118)
    pen.quadraticCurveTo(-62, 30, -14, 14)
    pen.lineTo(-8, -8)
    pen.lineTo(6, 12)
    pen.quadraticCurveTo(44, 34, 58, 66)
    pen.quadraticCurveTo(42, 86, 14, 64)
    pen.quadraticCurveTo(8, 90, 22, 118)
    pen.closePath()
    pen.fill()
    pen.stroke()
    pen.fillStyle = DARK
    pen.beginPath()
    pen.arc(14, 34, 4, 0, Math.PI * 2)
    pen.fill()
  }
}

/** The face of a card: its rank and suit in two corners, and the picture between them. */
export const cardFace = (card: number): CanvasTexture =>
  painted(WIDTH, HEIGHT, (pen, width, height) => {
    const suit = suitOf(card)
    const rank = rankOfCard(card)
    pen.fillStyle = PAPER
    pen.fillRect(0, 0, width, height)
    pen.strokeStyle = DARK
    pen.lineWidth = 9
    pen.strokeRect(5, 5, width - 10, height - 10)
    pen.save()
    pen.translate(width / 2 + 12, height / 2 + 14)
    if (isDragon(card)) {
      drawDragon(pen, suit)
    } else if (rank >= 10) drawCourt(pen, suit, rank)
    else
      for (const [x, y] of PIPS[rank] ?? []) {
        pen.save()
        pen.translate(x * 50, y * 122)
        drawMark(pen, suit, rank < 4 ? 92 : rank < 8 ? 78 : 62)
        pen.restore()
      }
    pen.restore()
    // The corner is what shows of a card in the fan, so it is large.
    for (const turn of [0, Math.PI]) {
      pen.save()
      pen.translate(width / 2, height / 2)
      pen.rotate(turn)
      pen.translate(-width / 2 + 41, -height / 2 + 45)
      pen.fillStyle = PAPER
      pen.fillRect(-29, -33, 60, 118)
      pen.fillStyle = INKS[suit]
      pen.font = 'bold 66px Georgia, serif'
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      const label = isDragon(card) ? 'Д' : (COURT[rank as keyof typeof COURT] ?? String(rank))
      pen.fillText(label, 0, 2)
      pen.translate(0, 58)
      drawMark(pen, suit, 48)
      pen.restore()
    }
  })

/** Backs are all alike: a dark lattice. */
export const cardBack = (): CanvasTexture =>
  painted(WIDTH, HEIGHT, (pen, width, height) => {
    pen.fillStyle = '#4b2416'
    pen.fillRect(0, 0, width, height)
    pen.strokeStyle = '#8a5a34'
    pen.lineWidth = 5
    for (let at = -height; at < width + height; at += 32) {
      pen.beginPath()
      pen.moveTo(at, 0)
      pen.lineTo(at + height, height)
      pen.moveTo(at + height, 0)
      pen.lineTo(at, height)
      pen.stroke()
    }
    pen.strokeStyle = '#c9a15c'
    pen.lineWidth = 14
    pen.strokeRect(9, 9, width - 18, height - 18)
  })
