import { useState } from 'react'
import { useEscape } from '../useEscape.ts'
import { PORTS } from '../../data/ports.ts'
import type { GameState } from '../../state/game.ts'
import { createRace, wealthOf, type Race } from '../../state/regatta.ts'
import { nextAttempt, ranked, triesLeft, type RegattaBook } from '../../state/regattaBook.ts'
import { formatAmount } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { raceTerms } from '../../state/regatta.ts'
import { Boatswain } from '../people/Person.tsx'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { RegattaFrame, RegattaHead, WealthChart } from './RegattaParts.tsx'
import { BestVoyage } from './RegattaHarbour.tsx'
import { RegattaScene } from './RegattaScene.tsx'
import { dealText, triesText } from './regattaText.ts'
import { leaderOf, type Leader } from './leader.ts'
import { useIsWide } from './useIsWide.ts'
import { useSharedTable } from './useSharedTable.ts'

type RegattaFinishProps = {
  game: GameState
  race: Race
  /** The regatta's book with this race already in it. */
  book: RegattaBook
  onHarbour: () => void
  onAgain: (race: GameState, leader?: Leader) => void
}

const verdict = (place: number, races: number, gain: number): string => {
  if (races === 1) return 'Перший заїзд є, капітане. Тепер знаємо, що треба перевершити.'
  if (place === 1) return `Найкраща спроба тижня, капітане! На ${formatAmount(gain)} більше, ніж раніше.`
  return `Цього разу не перевершили, капітане. До найкращої спроби бракує ${formatAmount(-gain)}.`
}

/** The race is over: what came of it, against the captain's other tries this week. */
export const RegattaFinish = ({ game, race, book, onHarbour, onAgain }: RegattaFinishProps) => {
  useEscape(onHarbour)
  const [isStarting, setStarting] = useState(false)
  const isWide = useIsWide()
  const terms = raceTerms(race.week)
  const score = wealthOf(game)
  const places = ranked(book.attempts)
  const place = places.findIndex(({ attempt }) => attempt === race.attempt) + 1
  const [rival] = places.filter(({ attempt }) => attempt !== race.attempt)
  const next = nextAttempt(book)
  const days = race.wealth.length - 1
  const shared = useSharedTable(race.week)
  const mine = shared?.table?.rows.find(({ isMine }) => isMine)
  return (
    <RegattaFrame
      isWide={isWide}
      scene={(coveredRight) => (
        <>
          <RegattaScene
            portId={terms.startPort}
            shipType={terms.ship}
            boats={[{ id: 'own', name: `«${game.captain.shipName}»`, score, place, isOwn: true }]}
            coveredRight={coveredRight}
            hasBunting
          />
          <Boatswain className="pointer-events-none absolute -bottom-16 -left-3 z-10 w-36 lg:-bottom-20 lg:left-2 lg:w-72" />
          <p className="absolute top-3 left-3 z-10 max-w-[62%] rounded-xl border border-[#c9ab72] bg-[#fdf6e2] px-3 py-2 text-[15px] leading-5 text-[#2a1f14] shadow-lg lg:top-auto lg:bottom-80 lg:left-44 lg:max-w-80 lg:px-5 lg:py-3 lg:text-xl lg:leading-7">
            {verdict(place, places.length, score - (rival?.score ?? 0))}
          </p>
        </>
      )}
      head={
        <RegattaHead
          portId={terms.startPort}
          title="Фініш!"
          note={`Регата тижня · ${PORTS[terms.startPort].name} · спроба ${race.attempt}`}
        />
      }
      foot={
        <>
          <div className="flex gap-2">
            <button type="button" onClick={onHarbour} className={`${INK_BUTTON} min-h-11 px-4! text-base!`}>
              У гавань
            </button>
            <button
              type="button"
              disabled={next === undefined || isStarting}
              onClick={() => {
                if (next === undefined) return
                setStarting(true)
                onAgain(createRace(race.week, next, game.captain && {
                  captainName: game.captain.name,
                  shipName: game.captain.shipName,
                }), leaderOf(shared?.table))
              }}
              className={`${SEAL_BUTTON} min-h-11 flex-1 px-2! text-lg`}
            >
              Спробувати ще раз
            </button>
          </div>
          <p className="text-center font-sans text-[13px] text-stone-600">
            {triesText(triesLeft(book))}
          </p>
        </>
      }
    >
      <div className="flex shrink-0 items-end justify-between gap-3">
        <p>
          <small className="block font-sans text-[13px] text-stone-600">Статки на {days}-й день</small>
          <b className="flex items-center gap-2 font-sans text-[32px] leading-9 tabular-nums">
            <Coin className="h-7 w-7" />
            {formatAmount(score)}
          </b>
        </p>
        <p className="text-right">
          <small className="block font-sans text-[13px] text-stone-600">Серед твоїх спроб</small>
          <b className="block font-sans text-[32px] leading-9 tabular-nums">
            {place}
            <span className="text-lg text-stone-600"> з {places.length}</span>
          </b>
        </p>
      </div>
      {shared && (
        <p role="status" className="text-[15px] leading-5">
          {mine && shared.table ? (
            <>
              <b>Спільна таблиця:</b> твоє місце {mine.place} з {shared.table.total}.
            </>
          ) : shared.isBusy ? (
            'Надсилаємо заїзд до спільної таблиці…'
          ) : shared.error ? (
            'Немає зв’язку зі спільною таблицею. Заїзд збережено, він надішлеться пізніше.'
          ) : (
            'Щоб стати до спільної таблиці, запишися в гавані.'
          )}
        </p>
      )}
      <WealthChart
        wealth={race.wealth}
        label="ця"
        other={rival && { wealth: rival.wealth, label: place === 1 ? 'друга' : 'найкраща' }}
      />
      {race.best && <BestVoyage>{dealText(race.best)}</BestVoyage>}
      <p className="text-[15px] leading-5 text-stone-600">
        Рахуються гроші й товар у трюмі за ціною, яку ти за нього дав.
      </p>
    </RegattaFrame>
  )
}
