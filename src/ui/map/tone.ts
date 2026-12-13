import { GAIN_TEXT, LOSS_TEXT } from '../theme.ts'
import type { Tone } from './hudModel.ts'

const TONE_TEXT = {
  plain: 'text-stone-900',
  gain: GAIN_TEXT,
  loss: LOSS_TEXT,
  muted: 'text-stone-500',
} as const satisfies Record<Tone, string>

/** The ink for a figure: plain, the olive of a gain, the brick of a loss, or faded. */
export const toneText = (tone: Tone): string => TONE_TEXT[tone]
