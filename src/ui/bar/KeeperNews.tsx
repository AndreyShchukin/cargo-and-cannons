import { GOODS } from '../../data/goods.ts'
import { PORTS } from '../../data/ports.ts'
import { ASKING_TRACE, MEETING_PORT } from '../../data/saldana.ts'
import { RUMOUR_GAIN, RUMOUR_PRICE } from '../../data/secrecy.ts'
import { daysToRumour } from '../../engine/secrecy.ts'
import { SHORTAGE_NAMES, eventEffect, isGlut } from '../../engine/towns.ts'
import { newsHere, usualRun, wagerWonHere, type News } from '../../state/bar.ts'
import type { GameState } from '../../state/game.ts'
import { isSaldanaWaiting, saldanaNow } from '../../state/saldana.ts'
import { secrecyNow, taleBar } from '../../state/secrecy.ts'
import { formatAmount, formatDays } from '../format.ts'
import { Coin, GoodIcon } from '../GoodIcon.tsx'
import { TAVERN_WORD } from '../island/saldanaText.ts'
import { TAVERN_LOOKS } from '../tavernLooks.ts'
import { TALES } from '../island/secrecyText.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { LoadLines } from './LoadLines.tsx'

/** The keeper works out this many of the best runs; the rest is news without advice. */
const ADVISED = 3

/** Free talk at the bar: which news is worth a voyage, with what aboard, and what else is going on. */
export const KeeperAdvice = ({ game }: { game: GameState }) => {
  const news = newsHere(game)
  const advised = news.filter(({ load }) => load).slice(0, ADVISED)
  const others = news.filter((each) => !advised.includes(each))
  return (
    <div className="flex flex-col gap-2">
      <h4 className="font-serif text-lg font-semibold text-stone-900">Куди варто плисти</h4>
      {advised.length > 0 && (
        <ul className="flex flex-col gap-2">
          {advised.map((each) => (
            <AdviceRow key={each.portId} news={each} today={game.day} />
          ))}
        </ul>
      )}
      <UsualRunCard game={game} hasNews={advised.length > 0} />
      {others.length > 0 && (
        <details className="text-sm text-stone-700">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
            Інші новини ({others.length})
          </summary>
          <ul className="list-disc pl-5">
            {others.map(({ portId, event, days, isInTime }) => (
              <li key={portId}>
                {PORTS[portId].name}: {SHORTAGE_NAMES[event.cause]},{' '}
                {eventEffect(event, GOODS[event.good].name)} ще{' '}
                {formatDays(event.until - game.day)}
                {days !== undefined && `, пливти ${formatDays(days)}`}
                {!isInTime && ', не встигнеш'}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

const CARD =
  'flex items-start gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] px-3 py-2 text-sm text-stone-700 shadow-sm'

const AdviceRow = ({ news, today }: { news: News; today: number }) => {
  const { portId, event, days = 0, load } = news
  if (!load) return null
  const left = formatDays(event.until - today)
  return (
    <li className={CARD}>
      <GoodIcon goodId={event.good} className="mt-0.5 h-8 w-8 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-serif text-base font-semibold text-stone-900">
          {isGlut(event) ? `Привезти сюди: ${PORTS[portId].name}` : `Везти туди: ${PORTS[portId].name}`}
        </p>
        <LoadLines load={load} />
        <p className="text-[13px] text-stone-600">
          {SHORTAGE_NAMES[event.cause]} ще {left} · {formatDays(days)} ходу
          {isGlut(event) && ', і стільки ж назад'}
        </p>
      </div>
    </li>
  )
}

/** The run that pays in ordinary days, with or without news; its prices are the sailors' to tell. */
const UsualRunCard = ({ game, hasNews }: { game: GameState; hasNews: boolean }) => {
  const run = usualRun(game)
  if (!run && hasNews) return null
  if (!run)
    return (
      <p className={CARD}>
        Для твого трюму й гаманця звідси зараз немає рейсу, який я б радив. Розпитай моряків про
        ціни в них удома.
      </p>
    )
  return (
    <div className={CARD}>
      <GoodIcon goodId={run.goodId} className="mt-0.5 h-8 w-8 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-serif text-base font-semibold text-stone-900">
          {GOODS[run.goodId].name}: {PORTS[run.portId].name}
        </p>
        <p>
          {!hasNews && 'Термінових новин, на яких заробиш, немає. '}У звичайні дні звідси найкраще
          йде цей товар, {formatDays(run.days)} ходу. Точні ціни знають моряки звідти.
        </p>
      </div>
    </div>
  )
}

/** A bet kept: this port's keeper holds the money. */
export const WagerPrize = ({ game, onCollect }: { game: GameState; onCollect: () => void }) => {
  const wager = wagerWonHere(game)
  if (!wager) return null
  return (
    <article className={`${CARD} items-center! justify-between`}>
      <p className="min-w-0">
        <b className="block font-serif text-base font-semibold text-stone-900">Заклад виграно</b>
        Корабель тут вчасно. Забери гроші до кінця дня {wager.by}.
      </p>
      <button
        type="button"
        onClick={onCollect}
        className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap ${SEAL_BUTTON}`}
      >
        Забрати <Coin className="h-5 w-5" /> {formatAmount(wager.win)}
      </button>
    </article>
  )
}

/** From the second trace on don Enrique asks about the captain in every tavern. */
export const EnriqueWord = ({ game }: { game: GameState }) => {
  const saldana = saldanaNow(game)
  if (!saldana || saldana.traces.length < ASKING_TRACE) return null
  return (
    <p className="rounded-md border border-amber-900/30 bg-[#e8d9b4] px-3 py-2 font-serif text-stone-800 italic">
      {TAVERN_WORD}
      {isSaldanaWaiting(game) && (
        <span className="mt-1 block font-sans text-sm text-stone-700 not-italic">
          Тепер він чекає на тебе: {TAVERN_LOOKS[MEETING_PORT].name}, {PORTS[MEETING_PORT].name}.
        </span>
      )}
    </p>
  )
}

/** A false tale about the island: once the small town has a secret to keep. */
export const TaleCard = ({ game, onTell }: { game: GameState; onTell: () => void }) => {
  const secrecy = secrecyNow(game)
  // Once the city's story has ended nobody is left to be led astray.
  if (!secrecy || secrecy.isOver) return null
  const bar = taleBar(game)
  const { rumourOn } = secrecy
  const isJustTold = rumourOn === game.day
  return (
    <article className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm">
      <h3 className="font-serif text-lg font-semibold text-stone-900">Чутка про острів</h3>
      <p className="font-serif text-stone-700 italic">{TALES[game.day % TALES.length]}</p>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-stone-600">
          {isJustTold
            ? 'За столами вже сперечаються, де саме льоди. Тепер шукатимуть там.'
            : bar === 'legend'
              ? 'Про острів ніхто й не говорить. Нехай так і буде.'
              : bar === 'too-soon'
                ? `Попередню ще переказують. Нова піде за ${formatDays(daysToRumour(secrecy, game.day))}.`
                : `Пригости всіх і пошли цікавих не туди. Таємниця зросте на ${RUMOUR_GAIN}, зараз ${secrecy.level}.`}
        </p>
        {(bar === undefined || bar === 'no-gold') && (
          <button
            type="button"
            onClick={onTell}
            disabled={bar !== undefined}
            className={`min-h-11 shrink-0 whitespace-nowrap ${INK_BUTTON}`}
          >
            Пустити за {RUMOUR_PRICE}
          </button>
        )}
      </div>
    </article>
  )
}

