import { darker, hand, lighter, line, oval, shape } from './figure.ts'

/** What each trade holds, and the arm that holds it. Same canvas as the figure. */

export const BRASS = '#d9ab4c'
const BRASS_DARK = '#8a5f1e'
const LINEN = '#ece2cc'

type Point = readonly [x: number, y: number]

type ArmOptions = {
  /** Sleeves rolled up. */
  isBare?: boolean
  flip?: 1 | -1
  /** Turn of the fist, in degrees. */
  rot: number
  width?: number
}

/** A forearm from the elbow to the wrist, in the coat's cloth, ending in a fist. */
export const arm = (
  [ex, ey]: Point,
  [hx, hy]: Point,
  coat: string,
  skin: string,
  { isBare = false, flip = 1, rot, width = 58 }: ArmOptions,
): string => {
  const length = Math.hypot(hx - ex, hy - ey)
  const nx = -(hy - ey) / length
  const ny = (hx - ex) / length
  // A point `t` of the way to the wrist, `o` units off the bone.
  const at = (t: number, o: number) =>
    `${(ex + (hx - ex) * t + nx * o).toFixed(1)} ${(ey + (hy - ey) * t + ny * o).toFixed(1)}`
  const half = width / 2
  const wrist = half - (isBare ? 10 : 6)
  const color = isBare ? skin : coat
  const outer = `M${at(0, -half - 6)}C${at(0.4, -half - 4)} ${at(0.7, -half + 3)} ${at(0.86, -wrist)}`
  const inner = `C${at(0.7, half - 3)} ${at(0.4, half + 4)} ${at(0, half + 6)}Z`
  const sleeve = isBare
    ? shape(
        `M${at(0, -half - 12)}L${at(0.3, -half - 9)}Q${at(0.36, 0)} ${at(0.3, half + 9)}L${at(0, half + 12)}Z`,
        coat,
      ) +
      line(
        `M${at(0.12, -half - 8)}Q${at(0.18, 0)} ${at(0.12, half + 8)}M${at(0.22, -half - 8)}Q${at(0.28, 0)} ${at(0.22, half + 8)}`,
        darker(coat, 0.35),
        2.4,
        'opacity=".6"',
      )
    : line(
        `M${at(0.25, -half)}Q${at(0.32, 0)} ${at(0.24, half)}M${at(0.5, -half + 4)}Q${at(0.55, 0)} ${at(0.5, half - 4)}`,
        darker(coat, 0.5),
        2,
        'opacity=".45"',
      ) +
      shape(
        `M${at(0.78, -half + 1)}L${at(0.93, -half + 3)}Q${at(0.96, 0)} ${at(0.93, half - 3)}L${at(0.78, half - 1)}Q${at(0.82, 0)} ${at(0.78, -half + 1)}Z`,
        LINEN,
      )
  return (
    shape(`${outer}L${at(0.86, wrist)}${inner}`, color) +
    shape(
      `M${at(0, 8)}C${at(0.4, 8)} ${at(0.7, 6)} ${at(0.86, 4)}L${at(0.86, wrist)}${inner}`,
      '#120a06',
      'opacity=".3"',
    ) +
    line(outer, lighter(color, 0.4), 2.5, 'opacity=".5"') +
    sleeve +
    hand(hx, hy, skin, { flip, rot })
  )
}

type Held = (coat: string, skin: string) => string

const ASTROLABE_MARKS = Array.from(
  { length: 24 },
  (_, i) =>
    `<path d="M0 -54V-47" stroke="#6b4514" stroke-width="1.8" transform="rotate(${i * 15})"/>`,
).join('')

/** The navigator: an astrolabe by its ring, a rolled chart in the other hand. */
export const astrolabeAndChart: Held = (coat, skin) =>
  shape('M286 392L372 318L392 342L306 416Z', '#ead9ae') +
  shape('M300 404L386 332L392 342L306 416Z', '#7a5a30', 'opacity=".35"') +
  oval(382, 330, 9, 16, '#d0b981', 'transform="rotate(50 382 330)"') +
  line('M378 326C384 326 388 332 384 336', BRASS_DARK) +
  arm([40, 560], [112, 300], coat, skin, { rot: 8 }) +
  arm([372, 560], [318, 400], darker(coat, 0.18), darker(skin, 0.08), { flip: -1, rot: -20 }) +
  `<g transform="translate(118 396)"><circle r="50" fill="none" stroke="${BRASS_DARK}" stroke-width="13"/><circle r="50" fill="none" stroke="${BRASS}" stroke-width="9"/>${ASTROLABE_MARKS}<path d="M-46 0H46M0 -46V46" stroke="${BRASS_DARK}" stroke-width="5"/><path d="M-46 0H46M0 -46V46" stroke="${BRASS}" stroke-width="3"/><g transform="rotate(-38)"><rect x="-54" y="-5" width="108" height="10" rx="4" fill="#f0cc78" stroke="${BRASS_DARK}" stroke-width="1.6"/><rect x="-42" y="-12" width="7" height="14" fill="${BRASS}"/><rect x="35" y="-12" width="7" height="14" fill="${BRASS}"/></g><circle r="6" fill="${BRASS_DARK}"/><circle cy="-63" r="9" fill="none" stroke="${BRASS}" stroke-width="4"/></g>`

/** The merchant: a balance with coins against a spice, and a full purse. */
export const scalesAndPurse: Held = (coat, skin) =>
  arm([26, 560], [104, 280], coat, skin, { rot: 6 }) +
  '<g transform="translate(6 52)">' +
  line('M100 262V292', BRASS_DARK, 4) +
  line('M40 296H160', BRASS_DARK, 7) +
  line('M40 295H160', BRASS, 4) +
  oval(100, 262, 7, 7, BRASS) +
  line('M42 298L18 370M42 298L66 370M158 298L134 370M158 298L182 370', '#6b4a20', 1.8) +
  shape('M12 370H72C68 392 16 392 12 370ZM128 370H188C184 392 132 392 128 370Z', BRASS) +
  shape(
    'M44 370H72C70 386 58 388 44 387ZM160 370H188C186 386 174 388 160 387Z',
    BRASS_DARK,
    'opacity=".6"',
  ) +
  oval(42, 366, 17, 6, '#f0cc78') +
  oval(40, 360, 14, 5, '#d9a93e') +
  shape('M142 370C142 352 172 350 176 370Z', '#6e7a3c') +
  '</g>' +
  shape(
    'M288 420C270 452 268 500 292 516C318 526 350 520 358 500C364 470 352 440 340 420Z',
    '#8a6236',
  ) +
  shape(
    'M330 420C340 460 340 500 320 520C346 520 356 510 358 500C364 470 352 440 340 420Z',
    '#2a160a',
    'opacity=".35"',
  ) +
  line('M284 422C304 432 326 432 344 422', '#e0c48a', 5) +
  arm([384, 570], [318, 404], darker(coat, 0.22), darker(skin, 0.08), { flip: -1, rot: -14 })

/** The cook: a steaming ladle, sleeves rolled up. */
export const ladle: Held = (coat, skin) =>
  line('M88 330L70 170', '#5a3a20', 12) +
  line('M86 330L68 170', '#8e6238', 6) +
  shape('M34 122C34 156 60 176 82 170C104 164 112 136 104 112Z', '#8c8478') +
  shape('M60 160C90 164 106 140 104 112L82 116C86 136 78 154 60 160Z', '#3a342e', 'opacity=".5"') +
  oval(69, 117, 36, 12, '#5c554c', 'transform="rotate(-8 69 117)"') +
  oval(69, 118, 29, 8, '#b9642e', 'transform="rotate(-8 69 117)"') +
  oval(60, 117, 7, 3.5, '#e0b060') +
  oval(78, 115, 6, 3, '#7d8a3a') +
  line('M52 98C46 84 60 78 54 62M76 94C70 80 84 74 78 56', '#fff6e0', 4, 'opacity=".35"') +
  arm([24, 560], [88, 318], coat, skin, { isBare: true, rot: -4, width: 72 }) +
  arm([392, 560], [286, 446], darker(coat, 0.13), darker(skin, 0.08), {
    isBare: true,
    flip: -1,
    rot: -44,
    width: 72,
  })

/** The surgeon: a flask of tincture and his chest. */
export const flaskAndChest: Held = (coat, skin) =>
  shape(
    'M88 210H112V246C132 258 142 278 138 298C134 322 66 322 62 298C58 278 68 258 88 246Z',
    '#cfe0d8',
    'opacity=".55"',
  ) +
  shape(
    'M65 282C90 274 112 292 137 282C142 316 124 318 100 318C76 318 58 316 65 282Z',
    '#8a3a24',
    'opacity=".9"',
  ) +
  line(
    'M88 214V246C68 258 58 278 62 298C66 322 134 322 138 298C142 278 132 258 112 246V214',
    '#eef6f0',
    2.6,
    'opacity=".85"',
  ) +
  line('M74 276C76 266 82 260 88 256', '#fff', 4, 'opacity=".8"') +
  shape('M86 194H114L111 214H89Z', '#a87a45') +
  arm([52, 565], [102, 336], coat, skin, { rot: 4, width: 52 }) +
  shape('M262 424H372V516H262Z', '#6b4022') +
  shape('M262 424H372V446H262Z', '#83542e') +
  shape('M340 424H372V516H340Z', '#1a0c04', 'opacity=".3"') +
  line('M262 446H372', '#3a200e', 2.4) +
  `<rect x="309" y="438" width="16" height="18" rx="2" fill="${BRASS}"/>` +
  line('M294 424C294 402 340 402 340 424', '#3a200e', 7) +
  arm([378, 570], [316, 410], darker(coat, 0.2), darker(skin, 0.08), {
    flip: -1,
    rot: -10,
    width: 52,
  })

/** The lieutenant: a hand on the hilt. */
export const sword: Held = (coat, skin) =>
  shape('M306 470L396 560H350L290 492Z', '#3a2a1e') +
  line('M262 432L330 500', BRASS_DARK, 10) +
  line('M262 432L330 500', BRASS, 6) +
  line('M268 474C250 440 296 424 316 452C330 470 316 494 296 492', BRASS_DARK, 9) +
  line('M268 474C250 440 296 424 316 452C330 470 316 494 296 492', '#f0cc78', 5) +
  oval(256, 426, 11, 11, BRASS) +
  arm([392, 560], [296, 462], darker(coat, 0.18), darker(skin, 0.08), { flip: -1, rot: -52 }) +
  arm([20, 560], [96, 470], coat, skin, { rot: 46 })

/** The boatswain: arms folded. */
export const foldedArms: Held = (coat, skin) =>
  arm([30, 570], [300, 500], coat, skin, { rot: 78, width: 70, isBare: true }) +
  arm([376, 570], [100, 470], darker(coat, 0.2), darker(skin, 0.08), {
    flip: -1,
    rot: -70,
    width: 70,
    isBare: true,
  })

/** The steward: a quill and the ledger. */
export const quillAndLedger: Held = (coat, skin) =>
  shape('M206 398L344 378L360 520L222 540Z', '#6e2e20') +
  shape('M214 402L340 384L344 396L218 416Z', '#efe3c2') +
  line('M232 430L330 416M236 458L334 444', BRASS, 3) +
  shape('M320 382L344 378L360 520L336 524Z', '#1a0804', 'opacity=".3"') +
  shape('M100 350C104 300 124 250 166 200C166 240 140 300 108 344Z', '#efe9da') +
  line('M100 352C112 310 134 256 164 204', '#a89a7c', 2.4) +
  arm([46, 565], [104, 362], coat, skin, { rot: 6, width: 54 }) +
  arm([382, 565], [300, 520], darker(coat, 0.18), darker(skin, 0.08), {
    flip: -1,
    rot: -58,
    width: 54,
  })

/** The convoy captain: a spyglass. */
export const spyglass: Held = (coat, skin) =>
  `<g transform="translate(300 392) rotate(-52)"><rect x="-20" y="-15" width="72" height="30" rx="3" fill="#6b4022"/><rect x="52" y="-12" width="54" height="24" fill="${BRASS}"/><rect x="106" y="-9" width="40" height="18" fill="#c99a40"/><rect x="142" y="-12" width="9" height="24" rx="2" fill="${BRASS_DARK}"/><rect x="-28" y="-18" width="12" height="36" rx="3" fill="${BRASS}"/><rect x="48" y="-16" width="9" height="32" rx="2" fill="${BRASS_DARK}"/><path d="M-28 4H146V9H106V12H52V15H-16V18H-28Z" fill="#1a0c04" opacity=".35"/></g>` +
  arm([384, 565], [316, 376], darker(coat, 0.18), darker(skin, 0.08), { flip: -1, rot: -18 }) +
  arm([20, 560], [96, 470], coat, skin, { rot: 46 })

/** The shipwright: a caulker's mallet on the shoulder, a plank under the other arm. */
export const malletAndPlank: Held = (coat, skin) =>
  shape('M214 452L396 372L400 404L222 488Z', '#c9965a') +
  shape('M222 476L400 394L400 404L222 488Z', '#5a3a1c', 'opacity=".5"') +
  line('M250 452L370 398M262 462L380 410', '#8a5f34', 2) +
  line('M96 430L60 226', '#5a3a20', 15) +
  line('M94 430L58 226', '#a8743e', 8) +
  shape('M14 196L108 178L116 222L22 240Z', '#8a5a34') +
  shape('M18 220L112 202L116 222L22 240Z', '#2e180a', 'opacity=".4"') +
  line('M32 193L40 236M92 182L100 225', '#4a2f1a', 6) +
  arm([28, 565], [88, 372], coat, skin, { rot: 8, isBare: true }) +
  arm([378, 565], [312, 432], darker(coat, 0.18), darker(skin, 0.08), { flip: -1, rot: -34, isBare: true })
