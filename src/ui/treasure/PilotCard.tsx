import type { GameState } from '../../state/game.ts'
import { pilotHere } from '../../state/treasure.ts'
import { formatDucats } from '../format.ts'
import { SEAL_BUTTON } from '../theme.ts'

/** The old pilot at the bar: a treasure map to sell, or a word on where the one in hand leads. */
export const PilotCard = ({ game, onPay }: { game: GameState; onPay: () => void }) => {
  const offer = pilotHere(game)
  if (!offer) return null
  const canPay = game.player.gold >= offer.price
  return (
    <article className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm">
      <h3 className="font-serif text-lg font-semibold text-stone-900">Старий лоцман</h3>
      <p className="font-serif text-stone-700 italic">
        {offer.kind === 'map'
          ? '«Капітане, є в мене одна мапа з хрестом. Сам уже не допливу, а тобі віддам недорого.»'
          : '«Покажи-но свій клаптик. О, цей берег я знаю. Скажу, скільки до нього миль.»'}
      </p>
      <button
        type="button"
        onClick={onPay}
        disabled={!canPay}
        className={`${SEAL_BUTTON} self-start whitespace-nowrap`}
      >
        {offer.kind === 'map' ? 'Купити мапу' : 'Розпитати'}: {formatDucats(offer.price)}
      </button>
      {!canPay && <p className="text-xs text-stone-500">Бракує дукатів.</p>}
    </article>
  )
}
