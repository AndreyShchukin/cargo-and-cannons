/** The bank hall is drawn on the same stage as the tavern halls, in pixels. */
export const BANK_WIDTH = 1112
export const BANK_HEIGHT = 552

/** The places in the counting-house a captain can walk up to. */
export type BankSpotId = 'board' | 'banker' | 'chest' | 'vault'

export const BANK_SPOT_IDS = [
  'board',
  'banker',
  'chest',
  'vault',
] as const satisfies readonly BankSpotId[]

export const BANK_SPOT_LABELS = {
  board: 'Дошка ставок',
  banker: 'Банкір',
  chest: 'Скринька договорів',
  vault: 'Скарбниця',
} as const satisfies Record<BankSpotId, string>

/** Where each place can be clicked, and where its ribbon hangs (`tagX`, `tagY` as box shares). */
export const BANK_SPOTS = {
  board: { x: 100, y: 64, w: 182, h: 250, tagX: 0.5, tagY: 0.08 },
  banker: { x: 404, y: 150, w: 470, h: 280, tagX: 0.5, tagY: 0.62 },
  chest: { x: 866, y: 64, w: 156, h: 250, tagX: 0.5, tagY: 0.08 },
  vault: { x: 860, y: 380, w: 196, h: 150, tagX: 0.5, tagY: 0.06 },
} as const

/** Where the live text sits on the picture: the bank's name plaque and the chalk numbers. */
export const SIGN_AT = { x: 644, y: 77 }
export const CHALK_ROWS = [
  { y: 176, kind: 'deposit' as const },
  { y: 238, kind: 'loan' as const },
]
export const CHALK_COLUMNS = [150, 192, 234]
