import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { KARUTA_DEALS, KARUTA_HAND } from '../../data/tigersCardsAndBeans.ts'
import {
  chooseBid,
  chooseCard,
  handPoints,
  isDragon,
  isHandOver,
  playable,
  rankOfCard,
  suitOf,
  takesOver,
  type Karuta,
  type KarutaSuit,
} from '../../engine/games/karuta.ts'
import { createRng } from '../../engine/rng.ts'
import { SEAL_BUTTON } from '../theme.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { karutaShowMs } from './showTimes.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 900

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./karuta3d.ts')).createKarutaTable(canvas, options)

const SUIT_NAMES = {
  swords: 'мечі',
  clubs: 'палиці',
  cups: 'чаші',
  coins: 'монети',
} as const satisfies Record<KarutaSuit, string>

const RANK_NAMES = { 1: 'дракон', 10: 'паж', 11: 'вершник', 12: 'король' } as const

const cardName = (card: number): string => {
  const rank = rankOfCard(card)
  return `${RANK_NAMES[rank as keyof typeof RANK_NAMES] ?? rank}, ${SUIT_NAMES[suitOf(card)]}`
}

/** How somebody whose advice is worth taking plays. */
const TEACHER = { guesses: 24, slip: 0 }

const BIDS = Array.from({ length: KARUTA_HAND + 1 }, (_, tricks) => tricks)

/** Our cards, that is, all but the rival's; advice must never come from looking at his. */
const adviceFor = (table: Karuta): { bid?: number; card?: number } => {
  const random = createRng(table.deals * 50 + table.played.length + 1)
  if (!table.bids)
    return { bid: chooseBid(table.hands.us, table.trump, table.first === 'us', TEACHER, random) }
  const card = chooseCard(table, TEACHER, random)
  return card === undefined ? {} : { card }
}

/** Karuta: promise a number of tricks, then take exactly so many. */
export const KarutaPlay = ({ game, match, actions }: PlayProps<'karuta'>) => {
  const { table, rival, stake, end } = match
  const { hands, bids, tricks, score, lead, last, trump } = table
  const handle = useTable3D(match, openTable)
  const isSettled = useSettled(table, () => karutaShowMs(table, isCalm()))
  const canAct = isSettled && table.turn === 'us' && !end && handle.table !== undefined
  const isOver = isHandOver(table)
  const isBidding = !bids
  const isChoosing = canAct && !isBidding && !isOver
  const open = useMemo(
    () => (isChoosing ? playable(hands.us, lead) : []),
    [isChoosing, hands, lead],
  )
  const [picked, setPicked] = useState<{ on: Karuta; card: number } | undefined>(undefined)
  const [bidding, setBidding] = useState<{ on: Karuta; tricks: number } | undefined>(undefined)
  const advice = useMemo(
    () => (stake === 0 && canAct && !isOver ? adviceFor(table) : {}),
    [stake, canAct, isOver, table],
  )
  const chosen = picked?.on === table && open.includes(picked.card) ? picked.card : undefined
  const card = chosen ?? advice.card ?? (open.length === 1 ? open[0] : undefined)
  const bid = bidding?.on === table ? bidding.tricks : advice.bid

  useEffect(() => {
    handle.table?.show({ game: table, open, isChoosing, selected: card })
  }, [handle.table, table, open, isChoosing, card])

  const play = () => {
    if (!isChoosing || card === undefined) return
    setPicked(undefined)
    actions.move({ gameId: 'karuta', move: { kind: 'play', card } })
  }
  const promise = () => {
    if (canAct && isBidding && bid !== undefined)
      actions.move({ gameId: 'karuta', move: { kind: 'bid', tricks: bid } })
  }
  const deal = () => canAct && isOver && actions.move({ gameId: 'karuta', move: { kind: 'deal' } })

  const onKey = (event: KeyboardEvent) => {
    const { key } = event
    const by = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0
    if (key === 'Enter' || key === ' ') {
      if (isOver) deal()
      else if (isBidding) promise()
      else play()
    } else if (by !== 0 && canAct && isBidding)
      setBidding({
        on: table,
        tricks: Math.max(0, Math.min(KARUTA_HAND, (bid ?? (by > 0 ? -1 : 1)) + by)),
      })
    else if (by !== 0 && open.length > 0) {
      const inOrder = hands.us.filter((each) => open.includes(each))
      const index = card === undefined ? (by > 0 ? -1 : 0) : inOrder.indexOf(card)
      const next = inOrder[(index + by + inOrder.length) % inOrder.length]
      if (next !== undefined) setPicked({ on: table, card: next })
    } else return
    event.preventDefault()
  }

  const trick = last?.trick
  const status = end
    ? 'Партію зіграно'
    : !isSettled && trick
      ? trick.winner === 'us'
        ? 'Взятка твоя'
        : 'Взятка його'
      : !isSettled && last?.move.kind === 'deal'
        ? 'Роздача…'
        : isOver
          ? 'Роздачу зіграно'
          : isBidding
            ? 'Скільки взяток візьмеш?'
            : table.turn === 'them'
              ? `${rival.name} думає…`
              : lead === undefined
                ? 'Ходи першим'
                : isDragon(lead)
                  ? 'Він поклав дракона'
                  : `Відповідай: ${SUIT_NAMES[suitOf(lead)]}`

  const promiseText = (side: 'us' | 'them'): string =>
    bids ? `${tricks[side]} з ${bids[side]}: +${handPoints(tricks[side], bids[side])}` : ''
  const note = isOver
    ? `Ти ${promiseText('us')} · він ${promiseText('them')}`
    : isBidding
      ? `Козир: ${SUIT_NAMES[suitOf(trump)]}. ${table.first === 'us' ? 'Перша карта твоя.' : 'Перша карта його.'}`
      : !isChoosing
        ? ''
        : card === undefined
          ? 'Торкни карту.'
          : `${cardName(card)}${
              lead === undefined
                ? ''
                : takesOver(lead, card, suitOf(trump))
                  ? ': візьме взятку'
                  : ': віддасть взятку'
            }`

  return (
    <MatchFrame
      game={game}
      match={match}
      actions={actions}
      isSettled={isSettled}
      resultDelay={RESULT_DELAY_MS}
      isWide
      status={status}
      score={
        <>
          Очки: ти <b>{score.us}</b> · він <b>{score.them}</b> · роздача{' '}
          {Math.min(KARUTA_DEALS, table.deals + (isOver ? 0 : 1))} з {KARUTA_DEALS}
        </>
      }
      hint={
        isBidding
          ? 'Порада: обіцяй стільки, скільки обрано.'
          : isChoosing
            ? 'Порада: поклади підняту карту.'
            : undefined
      }
      controls={
        <div className="pointer-events-auto flex w-full flex-col gap-1.5">
          {bids && !isOver && (
            <p className="text-sm whitespace-nowrap text-stone-700 short:text-xs">
              Взятки: ти{' '}
              <b>
                {tricks.us} з {bids.us}
              </b>{' '}
              · він{' '}
              <b>
                {tricks.them} з {bids.them}
              </b>{' '}
              · козир {SUIT_NAMES[suitOf(trump)]}
            </p>
          )}
          <p className="min-h-5 text-sm whitespace-nowrap text-stone-700 first-letter:uppercase short:text-xs">
            {note}
          </p>
          {isBidding && (
            <div
              role="radiogroup"
              aria-label="Скільки взяток обіцяєш"
              className="grid grid-cols-8 gap-1 short:grid-cols-4"
            >
              {BIDS.map((each) => (
                <button
                  key={each}
                  type="button"
                  role="radio"
                  aria-checked={each === bid}
                  onClick={() => setBidding({ on: table, tricks: each })}
                  disabled={!canAct}
                  className={`min-h-11 rounded border font-bold tabular-nums short:min-h-9 ${
                    each === bid
                      ? 'border-amber-950 bg-[#5a3a1c] text-amber-100'
                      : 'border-amber-900/40 bg-[#efe1bd] text-stone-800 hover:bg-[#f7ecd0]'
                  }`}
                >
                  {each}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => (isOver ? deal() : isBidding ? promise() : play())}
            disabled={!canAct || (isBidding ? bid === undefined : !isOver && card === undefined)}
            className={`min-h-11 w-full whitespace-nowrap ${SEAL_BUTTON}`}
          >
            {isOver
              ? 'Роздати ще'
              : isBidding
                ? bid === undefined
                  ? 'Обери число'
                  : `Обіцяю ${bid}`
                : 'Покласти карту'}
          </button>
        </div>
      }
      keysHelp="Стрілки вліво й вправо обирають число взяток або карту, Enter підтверджує."
      onEscape={() => {
        if (chosen === undefined) return false
        setPicked(undefined)
        return true
      }}
      onKey={onKey}
    >
      <TableCanvas
        handle={handle}
        onDown={({ x, y }) => {
          const touched = handle.table?.cardAt(x, y)
          if (touched === undefined || !open.includes(touched)) return
          if (touched === chosen) play()
          else setPicked({ on: table, card: touched })
        }}
      />
    </MatchFrame>
  )
}
