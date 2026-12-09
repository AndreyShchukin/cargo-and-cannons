import { FRIENDLY_FROM, HOSTILE_BELOW } from '../engine/reputation.ts'
import { GAIN_TEXT, LOSS_TEXT } from './theme.ts'

/** «друг», «нейтрально», «ворог»: how a country's authorities see the player. */
const standingWord = (standing: number): string =>
  standing >= FRIENDLY_FROM ? 'друг' : standing < HOSTILE_BELOW ? 'не довіряють' : 'нейтрально'

const signed = (value: number): string => (value > 0 ? `+${value}` : `${value}`)

/** A small seal with the player's standing in a country, toned by what it means. */
export const StandingBadge = ({ standing }: { standing: number }) => {
  const tone =
    standing >= FRIENDLY_FROM ? GAIN_TEXT : standing < HOSTILE_BELOW ? LOSS_TEXT : 'text-stone-600'
  return (
    <span
      title="Репутація в цій країні"
      className={`rounded border border-amber-900/30 bg-[#f4e9cc]/90 px-1.5 font-sans text-xs not-italic tabular-nums ${tone}`}
    >
      Репутація {signed(standing)} · {standingWord(standing)}
    </span>
  )
}
