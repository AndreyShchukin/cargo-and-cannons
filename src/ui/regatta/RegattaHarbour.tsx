import { useState, type ReactNode } from 'react'
import { useEscape } from '../useEscape.ts'
import { PORTS } from '../../data/ports.ts'
import { RACE_DAYS, RACE_TRIES } from '../../data/regatta.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { daysLeftInWeek, weekOf } from '../../engine/regatta.ts'
import type { GameState } from '../../state/game.ts'
import { createRace, raceTerms, shownDay, wealthOf, type RaceCaptain } from '../../state/regatta.ts'
import { nextAttempt, ranked, readBook, triesLeft, type Attempt } from '../../state/regattaBook.ts'
import { browserStorage } from '../../state/save.ts'
import { formatAmount, formatDays, formatDucats } from '../format.ts'
import { Coin, GoodIcon } from '../GoodIcon.tsx'
import { GAIN_TEXT, INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { Medal, RegattaFrame, RegattaHead, WealthChart } from './RegattaParts.tsx'
import { RegattaScene, type Boat } from './RegattaScene.tsx'
import { SharedTablePanel } from './SharedTablePanel.tsx'
import { leaderOf, type Leader } from './leader.ts'
import { useSharedTable } from './useSharedTable.ts'
import { dealText, newsText, triesText } from './regattaText.ts'
import { useIsWide } from './useIsWide.ts'

type RegattaHarbourProps = {
  /** The names from the captain's own voyage, if there is one. */
  names: RaceCaptain
  /** `leader` is the first of the shared table, to measure against on the way. */
  onSail: (race: GameState, leader?: Leader) => void
  onBack: () => void
}

/** The week's harbour: the terms everyone starts with, and the captain's own races so far. */
export const RegattaHarbour = ({ names, onSail, onBack }: RegattaHarbourProps) => {
  useEscape(onBack)
  const [now] = useState(() => Date.now())
  const week = weekOf(now)
  const [book] = useState(() => readBook(browserStorage(), week))
  const terms = raceTerms(week)
  const isWide = useIsWide()
  const places = ranked(book.attempts)
  const [chosen, setChosen] = useState<number | undefined>(places[0]?.attempt)
  const shown = places.find(({ attempt }) => attempt === chosen)
  const { run } = book
  const next = nextAttempt(book)
  const shared = useSharedTable(week)
  const [isOwnShown, setOwnShown] = useState(shared === undefined)
  const rows = isOwnShown ? undefined : shared?.table?.rows
  const mine = rows?.find(({ isMine }) => isMine)
  const ownName = names.shipName ? `«${names.shipName}»` : 'Твій корабель'
  const boats: Boat[] = rows
    ? [
        // The captain's own ship lies nearest, the leaders behind her.
        mine
          ? { id: 'own', name: 'Ти', place: mine.place, score: mine.score, isOwn: true }
          : { id: 'own', name: ownName, isOwn: true },
        ...rows
          .filter(({ place, isMine }) => place <= 3 && !isMine)
          .map(({ place, name, score }) => ({ id: `place-${place}`, name, place, score, isOwn: false })),
      ]
    : places.length > 0
      ? places.map(({ attempt, score }, i) => ({
          id: String(attempt),
          name: `Спроба ${attempt}`,
          place: i + 1,
          score,
          isOwn: false,
        }))
      : [{ id: 'own', name: ownName, isOwn: true }]
  const days = daysLeftInWeek(now)
  const record = Math.max(0, ...book.past.map(({ score }) => score))
  return (
    <RegattaFrame
      isWide={isWide}
      scene={(coveredRight) => (
        <RegattaScene
          portId={terms.startPort}
          shipType={terms.ship}
          boats={boats}
          chosen={!rows && places.length > 0 ? String(chosen) : undefined}
          {...(!rows && places.length > 0 && { onChoose: (id: string) => setChosen(Number(id)) })}
          coveredRight={coveredRight}
        />
      )}
      head={
        <RegattaHead
          portId={terms.startPort}
          title="Регата тижня"
          note={`Старт: ${PORTS[terms.startPort].name} · ${days === 1 ? 'останній день' : `ще ${formatDays(days)}`}`}
        />
      }
      foot={
        <>
          <div className="flex gap-2">
            <button type="button" onClick={onBack} className={`${INK_BUTTON} min-h-11 px-4! text-base!`}>
              Назад
            </button>
            <button
              type="button"
              disabled={!run && next === undefined}
              onClick={() => {
                const leader = leaderOf(shared?.table)
                if (run) onSail(run, leader)
                else if (next !== undefined) onSail(createRace(week, next, names), leader)
              }}
              className={`${SEAL_BUTTON} min-h-11 flex-1 px-2! text-lg`}
            >
              {run ? `Продовжити, день ${shownDay(run, run.day)}` : 'Вийти на старт'}
            </button>
          </div>
          <p className="text-center font-sans text-[13px] text-stone-600">
            {run
              ? `Спроба ${run.regatta?.attempt ?? 1} ще триває, статки ${formatAmount(wealthOf(run))}`
              : triesText(triesLeft(book))}
          </p>
        </>
      }
    >
      <ul className="grid shrink-0 grid-cols-3 gap-2 text-center">
        <Term value={String(RACE_DAYS)} note="днів плавання" />
        <Term value={SHIP_TYPES[terms.ship].name} note="твій корабель" />
        <Term value={formatAmount(terms.gold)} note="дукатів" />
      </ul>
      <p className="flex items-center gap-2.5 text-[15px] leading-5">
        <GoodIcon goodId={terms.news.goodId} className="h-9 w-9 shrink-0" />
        <span>
          <b>Новина тижня.</b> {newsText(terms)}
        </span>
      </p>
      {shared && (
        <div role="tablist" aria-label="Таблиця" className="grid shrink-0 grid-cols-2 gap-1 rounded bg-[#e6d5ab] p-1">
          <TableTab isOn={!isOwnShown} onClick={() => setOwnShown(false)}>
            Усі капітани{shared.table ? `, ${formatAmount(shared.table.total)}` : ''}
          </TableTab>
          <TableTab isOn={isOwnShown} onClick={() => setOwnShown(true)}>
            Мої спроби
          </TableTab>
        </div>
      )}
      {shared && !isOwnShown ? (
        <SharedTablePanel view={shared} wantedName={names.captainName ?? ''} />
      ) : (
        <Tries places={places} chosen={chosen} onChoose={setChosen} />
      )}
      {shared && !isOwnShown ? null : shown ? (
        <>
          <WealthChart wealth={shown.wealth} label={`спроба ${shown.attempt}`} />
          {shown.best && <BestVoyage>{dealText(shown.best)}</BestVoyage>}
          {shown.sent === 'refused' && (
            <p className="text-[15px] leading-5 text-stone-600 italic">
              Цей заїзд не потрапив до спільної таблиці: правила гри встигли оновитися.
            </p>
          )}
        </>
      ) : (
        <p className="text-[15px] leading-5 text-stone-600 italic">
          Ціни й погода щотижня однакові для всіх заїздів. Хто наторгує більше за {RACE_DAYS} днів, той
          і попереду.
        </p>
      )}
      {record > 0 && (
        <p className="font-sans text-[13px] text-stone-600">
          Твій рекорд минулих тижнів: <b className={GAIN_TEXT}>{formatDucats(record)}</b>
        </p>
      )}
    </RegattaFrame>
  )
}

type TableTabProps = { isOn: boolean; onClick: () => void; children: ReactNode }

const TableTab = ({ isOn, onClick, children }: TableTabProps) => (
  <button
    type="button"
    role="tab"
    aria-selected={isOn}
    onClick={onClick}
    className={`min-h-10 rounded-sm px-2 text-[15px] ${isOn ? 'bg-[#fbf3dc] font-bold shadow-sm' : 'text-stone-700'}`}
  >
    {children}
  </button>
)

export const BestVoyage = ({ children }: { children: ReactNode }) => (
  <p className="text-[15px] leading-5">
    <b>Найкращий рейс:</b> {children}
  </p>
)

const Term = ({ value, note }: { value: string; note: string }) => (
  <li className="rounded border border-[#8a6440]/35 bg-[#fbf3dc] px-1 py-1.5">
    <b className="block text-[17px] leading-5">{value}</b>
    <small className="font-sans text-[12px] text-stone-600">{note}</small>
  </li>
)

type TriesProps = {
  places: readonly Attempt[]
  chosen: number | undefined
  onChoose: (attempt: number) => void
}

/** The week's table: the captain's races by their score, then the tries still to come. */
const Tries = ({ places, chosen, onChoose }: TriesProps) => (
  <ol className="flex shrink-0 flex-col">
    {places.map(({ attempt, score }, i) => (
      <li key={attempt} className="border-t border-[#8a6440]/25 first:border-t-0">
        <button
          type="button"
          aria-pressed={attempt === chosen}
          onClick={() => onChoose(attempt)}
          className={`flex min-h-11 w-full items-center gap-2.5 px-2 text-left ${
            attempt === chosen ? 'rounded bg-[#5a3a1c] text-amber-100' : ''
          }`}
        >
          <Medal place={i + 1} />
          <span className="min-w-0 flex-1 truncate text-base font-semibold">Спроба {attempt}</span>
          <span className="flex items-center gap-1 font-sans text-[15px] font-semibold tabular-nums">
            <Coin className="h-4 w-4" />
            {formatAmount(score)}
          </span>
        </button>
      </li>
    ))}
    {Array.from({ length: RACE_TRIES - places.length }, (_, i) => (
      <li
        key={`free-${i}`}
        className="flex min-h-9 items-center gap-2.5 border-t border-[#8a6440]/25 px-2 text-[15px] text-stone-500 italic first:border-t-0"
      >
        <span className="h-7 w-7 shrink-0 rounded-full border-2 border-dashed border-[#8a6440]/50" />
        ще попереду
      </li>
    ))}
  </ol>
)
