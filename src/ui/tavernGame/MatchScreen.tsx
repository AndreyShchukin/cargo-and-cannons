import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { PORT_FROM, PORTS } from '../../data/ports.ts'
import { PORT_STATE } from '../../data/states.ts'
import { FIRST_WIN_XP, RIVALS, TAVERN_GAMES } from '../../data/tavernGames.ts'
import { chooseMove, countOf, movesIn, type Move } from '../../engine/games/alquerque.ts'
import type { MatchEnd, TavernMatch } from '../../engine/games/tavernTable.ts'
import type { GameState } from '../../state/game.ts'
import { favourBar } from '../../state/tavernGames.ts'
import { Coin } from '../GoodIcon.tsx'
import { CoatOfArms } from '../map/CoatOfArms.tsx'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { RuleList, type TavernGameActions } from './GameCorner.tsx'
import { rivalLook } from './rivalLooks.ts'
import type { Table3D } from './table3d.ts'

/** The rival's pause before a move, so the player sees his own man land first. */
const RIVAL_THINKS_MS = 850
/** The last move is watched to its end before the result covers the table. */
const RESULT_DELAY_MS = 1300

const isCalm = (): boolean =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

type MatchScreenProps = { game: GameState; match: TavernMatch; actions: TavernGameActions }

type Dialog = 'rules' | 'leave'

/** The match over the whole screen: the 3D table with the rival's card and the player's below. */
export const MatchScreen = ({ game, match, actions }: MatchScreenProps) => {
  const { table, rival, stake, end } = match
  const isLesson = stake === 0
  const isOurTurn = table.turn === 'us' && !end
  const moves = useMemo(() => (isOurTurn ? movesIn(table) : []), [table, isOurTurn])
  const [picked, setPicked] = useState<number | undefined>(undefined)
  const [cursor, setCursor] = useState<number | undefined>(undefined)
  const [dialog, setDialog] = useState<Dialog | undefined>(undefined)
  const [isResultShown, setResultShown] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const latest = useRef(actions)
  useEffect(() => {
    latest.current = actions
  }, [actions])

  // The man in the middle of a run of jumps is chosen for the player.
  const wanted = table.jumping ?? picked
  const selected = moves.some(({ from }) => from === wanted) ? wanted : undefined
  const advice = useMemo(
    () => (isLesson && isOurTurn ? chooseMove(table, { depth: 3, slip: 0 }, () => 0) : undefined),
    [isLesson, isOurTurn, table],
  )
  const targets = moves.filter(({ from }) => from === selected).map(({ to }) => to)

  useEffect(() => {
    if (table.turn !== 'them' || end) return
    const timer = window.setTimeout(() => latest.current.rivalPlays(), RIVAL_THINKS_MS)
    return () => window.clearTimeout(timer)
  }, [table, end])

  const isOver = end !== undefined
  useEffect(() => {
    if (!isOver) return
    const timer = window.setTimeout(() => setResultShown(true), RESULT_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [isOver])

  const choose = (point: number) => {
    if (selected !== undefined && targets.includes(point)) {
      setPicked(undefined)
      actions.play(selected, point)
    } else setPicked(moves.some(({ from }) => from === point) ? point : undefined)
  }

  useEffect(() => {
    root.current?.focus()
  }, [])

  // Escape belongs to the table while it is open: the port behind must not close.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      if (dialog) setDialog(undefined)
      else if (selected !== undefined && table.jumping === undefined) setPicked(undefined)
      else if (isOver) latest.current.leave()
      else setDialog('leave')
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [dialog, selected, table.jumping, isOver])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget || dialog || isOver) return
    const step = ARROW_STEPS[event.key]
    if (step) {
      event.preventDefault()
      setCursor((now) => (now === undefined ? 22 : stepped(now, step)))
    } else if ((event.key === 'Enter' || event.key === ' ') && cursor !== undefined) {
      event.preventDefault()
      choose(cursor)
    }
  }

  const status = end
    ? 'Партію зіграно'
    : !isOurTurn
      ? `${rival.name} думає…`
      : table.jumping !== undefined
        ? 'Бий далі тією ж фішкою'
        : moves[0]?.over !== undefined
          ? 'Твій хід: треба бити'
          : 'Твій хід'

  return createPortal(
    <div
      ref={root}
      role="application"
      aria-label={`${TAVERN_GAMES[match.gameId].name}: партія проти ${rival.name}. Стрілки ведуть по дошці, Enter обирає.`}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-[35] touch-none overflow-hidden bg-[#140b06] font-sans outline-none select-none"
    >
      <TableCanvas
        match={match}
        moves={moves}
        advice={selected === undefined ? advice : undefined}
        selected={selected}
        targets={targets}
        cursor={cursor}
        onPoint={(point) => {
          setCursor(undefined)
          choose(point)
        }}
      />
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
          className={`${PARCHMENT_CARD} mx-auto flex w-full max-w-xl flex-wrap items-center gap-x-4 gap-y-0.5 px-3 py-2 short:mx-0 short:w-48 short:flex-col short:items-start`}
        >
          <p
            role="status"
            className="font-serif text-lg leading-tight font-semibold text-stone-900 short:text-base"
          >
            {status}
          </p>
          <p className="ml-auto text-sm whitespace-nowrap text-stone-700 tabular-nums short:ml-0">
            Фішки: ти <b>{countOf(table.board, 'us')}</b> · він{' '}
            <b>{countOf(table.board, 'them')}</b>
          </p>
          {stake > 0 ? (
            <p className="flex items-center gap-1 text-sm whitespace-nowrap text-stone-700">
              Ставка <Coin className="h-4 w-4" />
              <b className="tabular-nums">{stake}</b>
            </p>
          ) : (
            <p className="w-full text-xs text-stone-600">
              {advice && selected === undefined
                ? 'Порада: сходи фішкою в золотому колі на золоту точку.'
                : 'Партія безплатна, вчися.'}
            </p>
          )}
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

type Step = { rows: number; cols: number }

const ARROW_STEPS: Partial<Record<string, Step>> = {
  ArrowUp: { rows: -1, cols: 0 },
  ArrowDown: { rows: 1, cols: 0 },
  ArrowLeft: { rows: 0, cols: -1 },
  ArrowRight: { rows: 0, cols: 1 },
}

const stepped = (point: number, { rows, cols }: Step): number => {
  const within = (value: number) => Math.max(0, Math.min(4, value))
  return within(Math.floor(point / 5) + rows) * 5 + within((point % 5) + cols)
}

type TableDialogProps = { title: string; children: React.ReactNode }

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
          Дошка «{TAVERN_GAMES[gameId].name}» тепер твоя. Досвід +{FIRST_WIN_XP}.
        </p>
      )}
      {(canHear || canHire) && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-stone-600">
            Або віддай ці {stake} дукатів і візьми натомість:
          </p>
          {canHear && (
            <button
              type="button"
              onClick={() => actions.takeFavour('prices')}
              className={`min-h-11 ${INK_BUTTON}`}
            >
              Ціни: {PORTS[rival.home].name}
            </button>
          )}
          {canHire && (
            <button
              type="button"
              onClick={() => actions.takeFavour('sailor')}
              className={`min-h-11 ${INK_BUTTON}`}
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

type TableCanvasProps = {
  match: TavernMatch
  moves: readonly Move[]
  advice: Move | undefined
  selected: number | undefined
  targets: readonly number[]
  cursor: number | undefined
  onPoint: (point: number) => void
}

/** The picture itself. The 3D code is fetched only when somebody sits down to play. */
const TableCanvas = ({
  match,
  moves,
  advice,
  selected,
  targets,
  cursor,
  onPoint,
}: TableCanvasProps) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [table, setTable] = useState<Table3D | undefined>(undefined)
  const [isBroken, setBroken] = useState(false)
  const [opening] = useState(() => ({ look: rivalLook(match.rival), stake: match.stake }))

  useEffect(() => {
    let cancelled = false
    let made: Table3D | undefined
    import('./table3d.ts')
      .then(({ createTable3D }) => {
        if (cancelled || !canvas.current) return
        made = createTable3D(canvas.current, { ...opening, isCalm: isCalm() })
        setTable(made)
      })
      .catch(() => {
        if (!cancelled) setBroken(true)
      })
    return () => {
      cancelled = true
      setTable(undefined)
      made?.dispose()
    }
  }, [opening])

  // The cards over the picture leave the board its room, also after the screen is turned.
  useEffect(() => {
    if (!table) return
    const measure = () => {
      const host = canvas.current?.parentElement
      if (!host) return
      const { height, width } = host.getBoundingClientRect()
      const cards = [...host.querySelectorAll('[data-hud]')].map((each) =>
        each.getBoundingClientRect(),
      )
      const [top, bottom] = cards
      if (!top || !bottom) return
      const isShort = width > height && height <= 500
      table.setInsets(
        isShort
          ? { top: 4, bottom: 4, left: bottom.right + 6, right: 12 }
          : { top: top.bottom + 4, bottom: height - bottom.top + 4, left: 4, right: 4 },
      )
    }
    measure()
    const watcher = new ResizeObserver(measure)
    const host = canvas.current?.parentElement
    if (host) {
      watcher.observe(host)
      for (const each of host.querySelectorAll('[data-hud]')) watcher.observe(each)
    }
    return () => watcher.disconnect()
  }, [table])

  const { board } = match.table
  useEffect(() => {
    table?.show({
      board,
      movable: moves.map(({ from }) => from),
      selected: selected ?? advice?.from,
      isLifted: selected !== undefined,
      targets: advice ? [advice.to] : targets,
      cursor,
    })
  }, [table, board, moves, selected, advice, targets, cursor])

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const point = table?.pointAt(event.clientX - box.left, event.clientY - box.top)
    if (point !== undefined) onPoint(point)
  }

  return (
    <>
      <canvas
        ref={canvas}
        onPointerDown={onPointerDown}
        className="absolute inset-0 h-full w-full"
      />
      {!table && (
        <p className="absolute inset-0 flex items-center justify-center p-8 text-center font-serif text-lg text-amber-100/90 italic">
          {isBroken
            ? 'Стіл не вдалося намалювати: браузер не показує 3D. Партію збережено; спробуй оновити сторінку або інший браузер.'
            : 'Моряк розставляє фішки…'}
        </p>
      )}
    </>
  )
}
