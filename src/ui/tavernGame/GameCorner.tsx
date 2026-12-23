import { useState } from 'react'
import { OPEN_PORT_IDS, PORT_FROM, PORTS } from '../../data/ports.ts'
import { PORT_STATE } from '../../data/states.ts'
import {
  COLLECTION,
  FIRST_WIN_XP,
  PORT_GAME,
  PRICES_STAKE,
  PURSE_PER_DAY,
  RIVALS,
  STAKES,
  TAVERN_GAMES,
  type TavernGameId,
} from '../../data/tavernGames.ts'
import type { BallPace } from '../../data/bikkelen.ts'
import type { Shot } from '../../engine/games/aimGame.ts'
import type { Grab } from '../../engine/games/bikkelen.ts'
import type { Side } from '../../engine/games/side.ts'
import {
  boardsMissing,
  boardWon,
  nicknameOf,
  type Favour,
  type TableMove,
  type TavernGames,
} from '../../engine/games/tavernTable.ts'
import type { GameState } from '../../state/game.ts'
import {
  gamesOf,
  matchHere,
  stakeBar,
  tableHere,
  type SitDownError,
  type TableOffer,
} from '../../state/tavernGames.ts'
import { formatAmount } from '../format.ts'
import { GamePicture } from '../GamePicture.tsx'
import { Coin } from '../GoodIcon.tsx'
import { CoatOfArms } from '../map/CoatOfArms.tsx'
import { LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { canDraw3D } from './canDraw3D.ts'
import { MatchScreen } from './MatchScreen.tsx'

/** What the player can do at the gaming table. */
export type TavernGameActions = {
  /** `lead`: who has the king at tablut or the tigers at rimau. */
  sitDown: (stake: number, lead: Side) => void
  play: (from: number, to: number) => void
  /** Sends a coin or a ball. */
  shoot: (shot: Shot) => void
  toss: (pace: BallPace) => void
  grab: (grab: Grab) => void
  /** Fingers, dice or men on a board. */
  move: (move: TableMove) => void
  rivalPlays: () => void
  takeFavour: (favour: Favour) => void
  leave: () => void
}

/** Games whose two sides differ: the player chooses one. */
const PARTS: Partial<Record<TavernGameId, readonly { side: Side; label: string }[]>> = {
  tablut: [
    { side: 'us', label: 'За короля' },
    { side: 'them', label: 'За нападників' },
  ],
  rimau: [
    { side: 'us', label: 'За тигрів' },
    { side: 'them', label: 'За людей' },
  ],
}

const openingText = ({ gameId, opens }: TableOffer): string => {
  if (gameId === 'morra') return 'Пальці викидаєте разом.'
  if (gameId === 'rimau') return 'Починають тигри.'
  if (gameId === 'karuta') return opens === 'us' ? 'Перша карта твоя.' : 'Перша карта його.'
  return opens === 'us' ? 'Починаєш ти.' : 'Починає він.'
}

type GameCornerProps = { game: GameState; actions: TavernGameActions }

const CARD =
  'flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm short:gap-1.5 short:p-2'

const BAR_TEXT = {
  'no-game': '',
  'bad-stake': '',
  'not-enough-gold': 'Бракує грошей на цю ставку.',
  'purse-empty': `Стільки в моряків уже немає. Щодня до столу додається ${PURSE_PER_DAY} дукатів.`,
} as const satisfies Record<SitDownError, string>

/** The gaming table before a match: who sits there, what is played and for how much. */
export const GameCorner = ({ game, actions }: GameCornerProps) => {
  const match = matchHere(game)
  const offer = tableHere(game)
  if (match) return <MatchScreen game={game} match={match} actions={actions} />
  if (!offer) return null
  const { name, origin, rules } = TAVERN_GAMES[offer.gameId]
  return (
    <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 short:grid-cols-2!">
      <RivalCard game={game} offer={offer} onSit={actions.sitDown} />
      <article className={CARD}>
        <h3 className="font-serif text-lg font-semibold text-stone-900">{name}</h3>
        <p className="font-serif text-sm text-stone-600 italic">{origin}</p>
        <RuleList rules={rules} />
        <Boards games={gamesOf(game)} />
      </article>
    </div>
  )
}

export const RuleList = ({ rules }: { rules: readonly string[] }) => (
  <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-stone-700">
    {rules.map((rule) => (
      <li key={rule}>{rule}</li>
    ))}
  </ul>
)

type RivalCardProps = {
  game: GameState
  offer: TableOffer
  onSit: (stake: number, lead: Side) => void
}

const RivalCard = ({ game, offer, onSit }: RivalCardProps) => {
  const { rival, isLesson, purse } = offer
  const [chosen, setChosen] = useState<number>(STAKES[0])
  const [lead, setLead] = useState<Side>('us')
  const parts = PARTS[offer.gameId]
  const stake = isLesson ? 0 : chosen
  const bar = stakeBar(game, offer, stake)
  const [isDrawable] = useState(canDraw3D)
  return (
    <article className={CARD}>
      <header className="flex items-center gap-3">
        <svg
          viewBox="-14 -14 28 28"
          className="h-10 w-10 shrink-0 short:h-8! short:w-8!"
          aria-hidden="true"
        >
          <CoatOfArms stateId={PORT_STATE[rival.home]} x={0} y={0} size={24} />
        </svg>
        <div className="min-w-0">
          <h3 className="truncate font-serif text-lg font-semibold text-stone-900">{rival.name}</h3>
          <p className="truncate text-sm leading-tight text-stone-600">
            {RIVALS[rival.skill].name} {PORT_FROM[rival.home]}, {RIVALS[rival.skill].note}
          </p>
        </div>
      </header>
      {isLesson ? (
        <p className="text-sm text-stone-700">
          Ти ще не грав у цю гру. Перша партія безплатна, з порадами до кожного ходу.
        </p>
      ) : (
        <>
          <div role="radiogroup" aria-label="Ставка" className="grid grid-cols-3 gap-2">
            {STAKES.map((each) => (
              <button
                key={each}
                type="button"
                role="radio"
                aria-checked={each === chosen}
                onClick={() => setChosen(each)}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded border font-bold tabular-nums ${
                  each === chosen
                    ? 'border-amber-950 bg-[#5a3a1c] text-amber-100'
                    : 'border-amber-900/40 bg-[#efe1bd] text-stone-800 hover:bg-[#f7ecd0]'
                } ${stakeBar(game, offer, each) ? 'opacity-50' : ''}`}
              >
                <Coin className="h-5 w-5" />
                {each}
              </button>
            ))}
          </div>
          <p className="text-xs text-stone-600">
            {bar ? (
              <span className={LOSS_TEXT}>{BAR_TEXT[bar]}</span>
            ) : (
              `Виграєш: +${stake} дукатів${
                stake >= PRICES_STAKE
                  ? `, або ціни порту ${PORTS[rival.home].name}, або матрос у команду`
                  : ' або матрос у команду'
              }. Програєш: −${stake}.`
            )}{' '}
            У гаманці столу {formatAmount(purse)}. {openingText(offer)}
          </p>
        </>
      )}
      {parts && (
        <div role="radiogroup" aria-label="Ким грати" className="grid grid-cols-2 gap-2">
          {parts.map(({ side, label }) => (
            <button
              key={side}
              type="button"
              role="radio"
              aria-checked={side === lead}
              onClick={() => setLead(side)}
              className={`min-h-11 rounded border text-sm font-bold whitespace-nowrap ${
                side === lead
                  ? 'border-amber-950 bg-[#5a3a1c] text-amber-100'
                  : 'border-amber-900/40 bg-[#efe1bd] text-stone-800 hover:bg-[#f7ecd0]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {!isDrawable && (
        <p className={`text-sm ${LOSS_TEXT}`}>
          Цей браузер не показує 3D, тож за ігровий стіл не сісти. Решта таверни працює.
        </p>
      )}
      <button
        type="button"
        onClick={() => onSit(stake, lead)}
        disabled={bar !== undefined || !isDrawable}
        className={`mt-auto min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
      >
        Сісти за стіл
      </button>
    </article>
  )
}

/** With this few boards left the player is told where to win them. */
const LAST_BOARDS = 5

const whereToWin = (family: TavernGameId): string => {
  const portId = OPEN_PORT_IDS.find((id) => PORT_GAME[id] === family)
  return `${TAVERN_GAMES[family].name}${portId ? ` (${PORTS[portId].name})` : ''}`
}

/** The collection: a picture of every board, faint until it is won. */
const Boards = ({ games }: { games: TavernGames }) => {
  const missing = boardsMissing(games)
  const nickname = nicknameOf(games)
  return (
    <section className="mt-auto flex flex-col gap-1.5 border-t border-amber-900/20 pt-2 text-xs text-stone-600">
      <h4 className="font-bold">
        Колекція: {COLLECTION.length - missing.length} з {COLLECTION.length}
      </h4>
      <ul className="grid grid-cols-8 gap-1">
        {COLLECTION.map((family) => {
          const won = boardWon(games, family)
          const name = TAVERN_GAMES[won ?? family].name
          return (
            <li key={family} title={won ? name : `${name}: ще не виграно`}>
              <GamePicture
                gameId={won ?? family}
                className={`aspect-square w-full max-w-10 ${won ? '' : 'opacity-25 grayscale'}`}
              />
              <span className="sr-only">{won ? name : `${name}: ще не виграно`}</span>
            </li>
          )
        })}
      </ul>
      <p>
        {nickname
          ? `Моряки звуть тебе «${nickname}».`
          : missing.length <= LAST_BOARDS
            ? `Лишилося виграти: ${missing.map(whereToWin).join(', ')}.`
            : `Перша перемога в грі дає її дошку й +${FIRST_WIN_XP} досвіду. За всі дошки моряки дадуть тобі прізвисько.`}
      </p>
    </section>
  )
}
