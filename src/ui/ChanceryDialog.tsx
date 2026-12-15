import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { PARDON_PRICE } from '../data/pardon.ts'
import { STATES, type StateId } from '../data/states.ts'
import { amendsPrice, standingWith } from '../engine/reputation.ts'
import { isWanted, type GameState } from '../state/game.ts'
import { formatAmount } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from './theme.ts'

type ChanceryDialogProps = {
  game: GameState
  stateId: StateId
  onMakeAmends: () => void
  onBuyPardon: () => void
  onClose: () => void
}

type OfferProps = {
  title: string
  text: string
  price: number
  gold: number
  action: string
  onBuy: () => void
}

const Offer = ({ title, text, price, gold, action, onBuy }: OfferProps) => (
  <section className="flex flex-col gap-2 rounded border border-amber-900/30 bg-[#fbf3dd] p-3">
    <h3 className="text-lg font-bold text-stone-900">{title}</h3>
    <p className="font-sans text-sm text-stone-700">{text}</p>
    <div className="flex flex-wrap items-center justify-between gap-2 font-sans">
      <span className="flex items-center gap-1.5 font-bold text-amber-900 tabular-nums">
        <Coin className="h-5 w-5" />
        {formatAmount(price)}
      </span>
      <button
        type="button"
        onClick={onBuy}
        disabled={gold < price}
        className={`min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
      >
        {action}
      </button>
    </div>
    {gold < price && (
      <p className={`font-sans text-xs ${LOSS_TEXT}`}>
        Бракує {formatAmount(price - gold)} дукатів.
      </p>
    )}
  </section>
)

/**
 * The governor's chancery: a bad standing with the port's country bought back
 * to neutral, and the king's pardon that calls the navies off the hunt.
 */
export const ChanceryDialog = ({
  game,
  stateId,
  onMakeAmends,
  onBuyPardon,
  onClose,
}: ChanceryDialogProps) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const standing = standingWith(game.reputation, stateId)
  const price = amendsPrice(game.reputation, stateId)
  const wanted = isWanted(game)
  const { gold } = game.player
  // Laid over the whole screen, out of the header's clipped box.
  return createPortal(
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-3"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chancery-title"
        onClick={(event) => event.stopPropagation()}
        className={`relative flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto p-4 font-serif ${PARCHMENT_CARD}`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити"
          className="absolute top-1 right-1 flex h-11 w-11 items-center justify-center text-2xl text-stone-600 hover:text-stone-900"
        >
          ×
        </button>
        <h2 id="chancery-title" className="pr-10 text-2xl font-bold text-stone-900">
          Канцелярія губернатора
        </h2>
        <p className="text-sm text-stone-600 italic">
          Щедрий дар скарбниці й церкві змушує чиновників забути старі гріхи. Дорого, але
          надійно.
        </p>
        {price > 0 && (
          <Offer
            title={`Репутація: ${STATES[stateId].name}`}
            text={`Зараз ${standing}. Після викупу стане 0, нейтрально: знову дадуть доручення й не дивитимуться косо. Друзями не зробить, це заробляють справами.`}
            price={price}
            gold={gold}
            action="Викупити"
            onBuy={onMakeAmends}
          />
        )}
        {wanted && (
          <Offer
            title="Королівське помилування"
            text={`Військові кораблі полюють на тебе ще ${game.wantedUntil - game.day} дн. Помилування знімає розшук одразу.`}
            price={PARDON_PRICE}
            gold={gold}
            action="Купити"
            onBuy={onBuyPardon}
          />
        )}
      </div>
    </div>,
    document.body,
  )
}
