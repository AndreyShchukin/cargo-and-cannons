import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PORT_FROM, PORTS } from '../../data/ports.ts'
import { PORT_STATE } from '../../data/states.ts'
import {
  COLLECTION,
  COLLECTOR_NICKNAME,
  FIRST_WIN_XP,
  RIVALS,
  TAVERN_GAMES,
} from '../../data/tavernGames.ts'
import { boardsMissing, type MatchEnd, type TavernMatch } from '../../engine/games/tavernTable.ts'
import type { GameState } from '../../state/game.ts'
import { favourBar, gamesOf } from '../../state/tavernGames.ts'
import { Coin } from '../GoodIcon.tsx'
import { CoatOfArms } from '../map/CoatOfArms.tsx'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { RuleList, type TavernGameActions } from './GameCorner.tsx'

/** The rival's pause before a move, so the player sees his own piece land first. */
const RIVAL_THINKS_MS = 850

type Dialog = 'rules' | 'leave'

type MatchFrameProps = {
  game: GameState
  match: TavernMatch
  actions: TavernGameActions
  /** The last move has been shown to its end. */
  isSettled: boolean
  /** The last move is watched to its end before the result covers the table. */
  resultDelay: number
  status: string
  score: ReactNode
  /** Advice under the score; shown in the free first match. */
  hint?: string | undefined
  /** Buttons that belong to this game. */
  controls?: ReactNode
  /** The card below needs more width on a phone held sideways. */
  isWide?: boolean
  /** How the keyboard plays this game, for screen readers. */
  keysHelp: string
  /** Something to put down before Escape means leaving; true if there was. */
  onEscape?: () => boolean
  onKey: (event: KeyboardEvent) => void
  /** The picture of the table. */
  children: ReactNode
}

/** The match over the whole screen: the rival's card above the table, the player's below. */
export const MatchFrame = ({
  game,
  match,
  actions,
  isSettled,
  resultDelay,
  status,
  score,
  hint,
  controls,
  isWide = false,
  keysHelp,
  onEscape,
  onKey,
  children,
}: MatchFrameProps) => {
  const { table, rival, stake, end } = match
  const [dialog, setDialog] = useState<Dialog | undefined>(undefined)
  const [isResultShown, setResultShown] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const latest = useRef({ actions, onEscape })
  useEffect(() => {
    latest.current = { actions, onEscape }
  }, [actions, onEscape])

  useEffect(() => {
    if (table.turn !== 'them' || end || !isSettled) return
    const timer = window.setTimeout(() => latest.current.actions.rivalPlays(), RIVAL_THINKS_MS)
    return () => window.clearTimeout(timer)
  }, [table, end, isSettled])

  const isOver = end !== undefined
  useEffect(() => {
    if (!isOver || !isSettled) return
    const timer = window.setTimeout(() => setResultShown(true), resultDelay)
    return () => window.clearTimeout(timer)
  }, [isOver, isSettled, resultDelay])

  useEffect(() => {
    root.current?.focus()
  }, [])

  // Escape belongs to the table while it is open: the port behind must not close.
  useEffect(() => {
    const onEscapeKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      if (dialog) setDialog(undefined)
      else if (latest.current.onEscape?.()) return
      else if (isOver) latest.current.actions.leave()
      else setDialog('leave')
    }
    window.addEventListener('keydown', onEscapeKey, true)
    return () => window.removeEventListener('keydown', onEscapeKey, true)
  }, [dialog, isOver])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target === event.currentTarget && !dialog && !isOver) onKey(event)
  }

  return createPortal(
    <div
      ref={root}
      role="application"
      aria-label={`${TAVERN_GAMES[match.gameId].name}: партія проти ${rival.name}. ${keysHelp}`}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-[35] touch-none overflow-hidden bg-[#140b06] font-sans outline-none select-none"
    >
      {children}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-2 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:p-4 short:py-2!">
        <div className="flex items-start justify-between gap-2" data-hud="top">
          <section
            className={`${PARCHMENT_CARD} flex min-w-0 items-center gap-2.5 px-3 py-1.5 short:w-48`}
          >
            <svg viewBox="-14 -14 28 28" className="h-9 w-9 shrink-0" aria-hidden="true">
              <CoatOfArms stateId={PORT_STATE[rival.home]} x={0} y={0} size={24} />
            </svg>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-base leading-tight font-semibold text-stone-900">
                {rival.name}
              </h2>
              <p className="truncate text-xs text-stone-600">
                {RIVALS[rival.skill].name} {PORT_FROM[rival.home]}
              </p>
            </div>
          </section>
          <div className="pointer-events-auto flex shrink-0 gap-1.5">
            <button
              type="button"
              onClick={() => setDialog('rules')}
              className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
            >
              Правила
            </button>
            {!end && (
              <button
                type="button"
                onClick={() => setDialog('leave')}
                className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
              >
                Здатися
              </button>
            )}
          </div>
        </div>
        <section
          data-hud="bottom"
          className={`${PARCHMENT_CARD} mx-auto flex w-full max-w-xl flex-wrap items-center gap-x-4 gap-y-0.5 px-3 py-2 short:mx-0 short:flex-col short:items-start ${isWide ? 'short:w-64' : 'short:w-48'}`}
        >
          <p
            role="status"
            className={`font-serif text-lg leading-tight font-semibold text-stone-900 short:text-base ${
              controls ? 'w-full sm:w-auto' : ''
            }`}
          >
            {status}
          </p>
          <p
            className={`text-sm whitespace-nowrap text-stone-700 tabular-nums short:ml-0 ${
              controls ? 'sm:ml-auto' : 'ml-auto'
            }`}
          >
            {score}
          </p>
          {stake > 0 ? (
            <p className="flex items-center gap-1 text-sm whitespace-nowrap text-stone-700">
              Ставка <Coin className="h-4 w-4" />
              <b className="tabular-nums">{stake}</b>
            </p>
          ) : (
            <p className="w-full text-xs text-stone-600">{hint ?? 'Партія безплатна, вчися.'}</p>
          )}
          {controls}
        </section>
      </div>
      {dialog === 'rules' && (
        <TableDialog title={TAVERN_GAMES[match.gameId].name}>
          <RuleList rules={TAVERN_GAMES[match.gameId].rules} />
          <button
            type="button"
            autoFocus
            onClick={() => setDialog(undefined)}
            className={`min-h-11 ${SEAL_BUTTON}`}
          >
            Грати далі
          </button>
        </TableDialog>
      )}
      {dialog === 'leave' && !end && (
        <TableDialog title="Встати з-за столу?">
          <p className="text-sm text-stone-700">
            {stake > 0
              ? `Партію буде програно, ставка ${stake} дукатів лишиться морякам.`
              : 'Партія безплатна, нічого не втратиш. Повчитися можна буде ще раз.'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={actions.leave} className={`min-h-11 ${INK_BUTTON}`}>
              Здатися
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => setDialog(undefined)}
              className={`min-h-11 ${SEAL_BUTTON}`}
            >
              Грати далі
            </button>
          </div>
        </TableDialog>
      )}
      {end && isResultShown && !dialog && (
        <ResultCard game={game} match={match} end={end} actions={actions} />
      )}
    </div>,
    document.body,
  )
}

type TableDialogProps = { title: string; children: ReactNode }

const TableDialog = ({ title, children }: TableDialogProps) => (
  <div className="absolute inset-0 flex touch-auto items-center justify-center bg-black/45 p-3">
    <section
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`${PARCHMENT_CARD} flex max-h-full w-full max-w-sm flex-col gap-3 overflow-y-auto px-4 py-4 short:py-3`}
    >
      <h2 className="font-serif text-xl leading-tight font-bold text-stone-900">{title}</h2>
      {children}
    </section>
  </div>
)

type ResultCardProps = {
  game: GameState
  match: TavernMatch
  end: MatchEnd
  actions: TavernGameActions
}

const RESULT_TITLES = {
  us: 'Перемога!',
  them: 'Програш',
  draw: 'Нічия',
} as const satisfies Record<MatchEnd['winner'], string>

/** How the match ended, and what may be taken in place of the winnings. */
const ResultCard = ({ game, match, end, actions }: ResultCardProps) => {
  const { stake, rival, gameId } = match
  const left = boardsMissing(gamesOf(game)).length
  const canHear = favourBar(game, 'prices') === undefined
  const canHire = favourBar(game, 'sailor') === undefined
  return (
    <TableDialog title={RESULT_TITLES[end.winner]}>
      {end.favour ? (
        <p className="text-sm text-stone-700">
          {end.favour === 'prices'
            ? `${rival.name} розповів, почому товари в порту ${PORTS[rival.home].name}. Ціни записано, їх видно й на мапі.`
            : `${rival.name} тепер матрос у твоїй команді.`}
        </p>
      ) : (
        <p className="text-sm text-stone-700">
          {stake === 0
            ? 'Тепер ти знаєш гру. Наступні партії йдуть на гроші.'
            : end.winner === 'draw'
              ? 'Сили рівні, кожен забирає свою ставку.'
              : end.winner === 'us'
                ? 'Гроші вже в гаманці:'
                : 'Ставка лишилася морякам:'}
          {stake > 0 && end.winner !== 'draw' && (
            <b className={`ml-1 tabular-nums ${end.winner === 'us' ? GAIN_TEXT : LOSS_TEXT}`}>
              {end.winner === 'us' ? '+' : '−'}
              {stake} дукатів
            </b>
          )}
        </p>
      )}
      {end.isFirstWin && (
        <p className="rounded border border-[#4f6b2a]/40 bg-[#4f6b2a]/10 px-3 py-2 text-sm text-[#3b5220]">
          Гра «{TAVERN_GAMES[gameId].name}» тепер у твоїй колекції: {COLLECTION.length - left} з{' '}
          {COLLECTION.length}. Досвід +{FIRST_WIN_XP}.
          {left === 0 && (
            <b className="mt-1 block font-serif text-base">
              Зібрано всі дошки! Відтепер моряки звуть тебе «{COLLECTOR_NICKNAME}».
            </b>
          )}
        </p>
      )}
      {(canHear || canHire) && (
        <div className="flex flex-col gap-2 short:flex-row short:flex-wrap">
          <p className="text-xs text-stone-600 short:w-full">
            Або віддай ці {stake} дукатів і візьми натомість:
          </p>
          {canHear && (
            <button
              type="button"
              onClick={() => actions.takeFavour('prices')}
              className={`min-h-11 whitespace-nowrap short:flex-1 ${INK_BUTTON}`}
            >
              Ціни: {PORTS[rival.home].name}
            </button>
          )}
          {canHire && (
            <button
              type="button"
              onClick={() => actions.takeFavour('sailor')}
              className={`min-h-11 whitespace-nowrap short:flex-1 ${INK_BUTTON}`}
            >
              Узяти його в команду
            </button>
          )}
        </div>
      )}
      <button type="button" autoFocus onClick={actions.leave} className={`min-h-11 ${SEAL_BUTTON}`}>
        Встати з-за столу
      </button>
    </TableDialog>
  )
}
