import { useState } from 'react'
import type { PortId } from '../../data/ports.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { HireStage, TableTop } from '../hiring/HireStage.tsx'
import { TalkQuestions } from '../hiring/TalkQuestions.tsx'
import { quoted } from '../hiring/talkText.ts'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { BarFigure } from './BarFigure.tsx'
import type { BarGuest } from './barGuests.ts'
import { DealerNews } from './DealerNews.tsx'
import { EnriqueWord, KeeperAdvice, TaleCard, WagerPrize } from './KeeperNews.tsx'
import { SailorNews } from './SailorNews.tsx'

type BarTalkProps = {
  game: GameState
  portId: PortId
  guest: BarGuest
  onHear: (about: PortId) => void
  onPayPilot: () => void
  onPayDiver: () => void
  onTellTale: () => void
  onDeal: () => void
  onCollectWager: () => void
  onLeave: () => void
}

const deedOf = (guest: BarGuest): string => {
  switch (guest.kind) {
    case 'keeper':
      return ''
    case 'sailor':
      return 'Пригостити'
    case 'pilot':
      return guest.sells === 'map' ? 'Купити мапу' : 'Розпитати'
    case 'diver':
      return 'Купити місце'
    case 'dealer':
      return { tip: 'Розпитати', wager: 'Побитися', lot: 'Купити' }[guest.deal.kind]
  }
}

/** A talk with one person at the bar: words are free, what he sells has its price on the button. */
export const BarTalk = ({ game, portId, guest, onLeave, ...actions }: BarTalkProps) => {
  const [asked, setAsked] = useState<string | undefined>(undefined)
  const answer = guest.questions.find(({ ask }) => ask === asked)?.answer
  const missing = Math.ceil((guest.price ?? 0) - game.player.gold)
  const pay = () => {
    setAsked(undefined)
    if (guest.kind === 'sailor') actions.onHear(guest.from)
    else if (guest.kind === 'pilot') actions.onPayPilot()
    else if (guest.kind === 'diver') actions.onPayDiver()
    else if (guest.kind === 'dealer') actions.onDeal()
  }
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-6 short:flex-row! short:gap-4">
      <HireStage
        portId={portId}
        backdrop="counter"
        className="hire-portrait h-[190px] sm:sticky sm:top-0 sm:h-[clamp(300px,100dvh-420px,480px)] sm:w-[38%] short:h-[calc(100dvh-5.5rem)]! short:min-h-[190px] short:w-[30%]!"
      >
        <BarFigure guest={guest} portId={portId} className="hire-portrait-figure" />
        <TableTop isBare />
      </HireStage>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-3 short:gap-2!">
        <header>
          <h3 className="font-serif text-[22px] leading-tight font-bold text-stone-900 sm:text-[27px] short:text-xl!">
            {guest.name}
          </h3>
          <p className="text-sm text-stone-600">{guest.about}</p>
        </header>
        <p aria-live="polite" className="hire-speech">
          {quoted(answer ?? guest.greeting)}
        </p>
        {guest.questions.length > 0 && (
          <TalkQuestions questions={guest.questions} asked={asked} onAsk={setAsked} />
        )}
        {guest.kind === 'keeper' && (
          <>
            <WagerPrize game={game} onCollect={actions.onCollectWager} />
            <KeeperAdvice game={game} />
            <EnriqueWord game={game} />
            <TaleCard game={game} onTell={actions.onTellTale} />
          </>
        )}
        {guest.kind === 'sailor' && <SailorNews game={game} portId={portId} about={guest.from} />}
        {guest.kind === 'dealer' && <DealerNews offer={guest.deal} day={game.day} />}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onLeave}
            className={`min-h-12 whitespace-nowrap short:min-h-11 ${INK_BUTTON} text-base!`}
          >
            {guest.price === undefined ? 'Дякую за розмову' : 'Іншим разом'}
          </button>
          {guest.price !== undefined && (
            <button
              type="button"
              onClick={pay}
              disabled={missing > 0 || guest.obstacle !== undefined}
              className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap short:min-h-11 ${SEAL_BUTTON}`}
            >
              {deedOf(guest)} <Coin className="h-5 w-5" /> {formatAmount(guest.price)}
            </button>
          )}
        </div>
        {missing > 0 && <p className={`text-sm ${LOSS_TEXT}`}>Бракує дукатів.</p>}
        {guest.obstacle && <p className={`text-sm ${LOSS_TEXT}`}>{guest.obstacle}</p>}
      </div>
    </div>
  )
}
