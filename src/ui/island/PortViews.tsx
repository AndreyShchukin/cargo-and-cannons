import { useState, type ReactNode } from 'react'
import { FREE_PORT_LEVEL, HOME_BANK_RATE, MOORING_FEE } from '../../data/freePort.ts'
import { SPY_LOSS } from '../../data/saldana.ts'
import { FORT_GUNS } from '../../data/liveBattle.ts'
import { homeSavings } from '../../engine/bank.ts'
import { levelOf } from '../../engine/career.ts'
import { createFreePort, createTown, homesOf, type Village } from '../../engine/village.ts'
import { daysToPage, type Saldana } from '../../engine/saldana.ts'
import type { Berth } from '../../engine/secrecy.ts'
import type { GameState } from '../../state/game.ts'
import { spyBerth } from '../../state/saldana.ts'
import { merchantOffers } from '../../state/secrecy.ts'
import { formatAmount, formatDays, formatDucats } from '../format.ts'
import { Figure } from '../people/Person.tsx'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { BELL_ART, BUILDING_ART } from './islandArt.ts'
import { RESIDENT_LOOKS } from './islandLooks.ts'
import { IslandScene } from './IslandScene.tsx'
import { Panel, Quote } from './IslandParts.tsx'
import { BUILDING_TEXT, RESIDENTS } from './islandText.ts'
import { SIXTH_PAGE, SPY_LINE } from './saldanaText.ts'
import { ForeignMerchant } from './SecrecyViews.tsx'

const TEXT = 'text-[15px] leading-snug sm:text-base short:text-sm!'

/** What still keeps the small town from becoming a port. */
export const PortAhead = ({ game }: { game: GameState }) => (
  <p className="rounded border border-amber-900/30 bg-[#fbf5e4] px-3.5 py-2.5 font-sans text-[15px] leading-snug short:text-sm!">
    <b>Далі порт.</b> Чужі кораблі ставатимуть тут, коли капітан матиме {FREE_PORT_LEVEL}-й рівень.
    Зараз у тебе {levelOf(game.career)}-й.
  </p>
)

/** The small town becomes a port, said aloud under the bell. */
export const PortFoundingView = ({
  village,
  onFound,
}: {
  village: Village
  onFound: () => void
}) => (
  <Panel
    isWide
    title={`«${village.name}» стає портом`}
    picture={<img src={BELL_ART} alt="" className="h-full w-full object-cover" />}
  >
    <Quote
      line={{
        text: 'Причал я вже подовжив. Скажи, що так і було задумано.',
        who: RESIDENTS.tome,
      }}
    />
    <ul className={`${TEXT} grid list-disc gap-1 pl-5`}>
      <li>
        Місця стане для{' '}
        {formatAmount(homesOf({ ...village, town: { ...createTown(0), port: createFreePort(0) } }))}{' '}
        людей.
      </li>
      <li>Переселенці чекатимуть гуртами по 60 і більше.</li>
      <li>Біля причалу стануть двоє чужих купців, кожен платить {MOORING_FEE} дукатів.</li>
      <li>Можна буде звести школу, банк і форт.</li>
    </ul>
    <button
      type="button"
      onClick={onFound}
      className={`${SEAL_BUTTON} mt-auto min-h-11 w-full whitespace-nowrap`}
    >
      Проголосити порт
    </button>
  </Panel>
)

/** A room with somebody in it, over the building's picture. */
const RoomPicture = ({ art, who }: { art: string; who: keyof typeof RESIDENT_LOOKS }) => (
  <div
    className="relative h-full w-full overflow-hidden bg-cover bg-center"
    style={{ backgroundImage: `url("${art}")` }}
  >
    <Figure
      look={RESIDENT_LOOKS[who]}
      className="absolute top-1 left-[24%] w-32 -translate-x-1/2 sm:w-56 lg:top-auto lg:-bottom-8 lg:w-72 short:top-auto! short:-bottom-6! short:w-48!"
    />
  </div>
)

type SchoolViewProps = { saldana: Saldana | undefined; day: number }

/** The sixth page of the old town's journal, once the captain has it or Beatris has pieced it together. */
const SixthPage = ({ days }: { days: number }) =>
  days > 0 ? (
    <p className={TEXT}>
      Шосту сторінку Беатріс складає з уривків. Ще {formatDays(days)}, якщо чайки не вкрадуть
      котрийсь.
    </p>
  ) : (
    <section
      aria-label="Шоста сторінка"
      className="flex flex-col gap-1.5 rounded border border-[#8a6a3c] bg-[#e6d3a2] px-3.5 py-2.5 font-serif text-[#33241a] shadow-inner"
    >
      <h3 className="font-bold">Шоста сторінка</h3>
      {SIXTH_PAGE.map((line) => (
        <p key={line} className={`${TEXT} italic`}>
          {line}
        </p>
      ))}
    </section>
  )

export const SchoolView = ({ saldana, day }: SchoolViewProps) => {
  const days = saldana && daysToPage(saldana, day)
  return (
    <Panel isWide title="Школа" picture={<RoomPicture art={BUILDING_ART.school} who="beatris" />}>
      <Quote line={BUILDING_TEXT.school.line} />
      <p className={TEXT}>
        Тут читатимуть журнал міста, яке стояло на острові до вас. Його сторінки лишилися в старому
        кварталі на схилі, під камінням.
      </p>
      {days !== undefined && <SixthPage days={days} />}
    </Panel>
  )
}

export const FortView = () => (
  <Panel
    isWide
    title="Форт"
    picture={<img src={BUILDING_ART.fort} alt="" className="h-full w-full object-cover" />}
  >
    <Quote line={BUILDING_TEXT.fort.line} />
    <ul className={`${TEXT} grid list-disc gap-1 pl-5`}>
      <li>
        У бою в гавані форт стріляє з {FORT_GUNS} гармат. Він б’є по кораблю, який зайшов у його
        коло, тож замани туди Крука.
      </li>
      <li>Набіг забирає чверть зерна й товару, а не половину.</li>
    </ul>
  </Panel>
)

type MerchantsViewProps = { game: GameState; onBuy: (berth: Berth) => void; onExpel: () => void }

/** The two berths for strangers. */
export const MerchantsView = ({ game, onBuy, onExpel }: MerchantsViewProps) => (
  <Panel
    isWide
    title="Чужі купці"
    picture={
      <div className="relative h-full w-full overflow-hidden">
        <div className="absolute bottom-0 left-1/2 w-[760px] -translate-x-[62.5%] lg:w-[940px]">
          {game.island && (
            <IslandScene
              island={game.island}
              label="Чужі кораблі біля причалу"
              merchants={merchantOffers(game).length}
              spots={[]}
              onPick={() => {}}
            />
          )}
        </div>
      </div>
    }
  >
    <Quote
      line={{
        text: spyBerth(game) ? SPY_LINE : 'Платять, не торгуючись. Саме це мене й турбує.',
        who: RESIDENTS.yusuf,
      }}
    />
    {spyBerth(game) && (
      <div className="flex flex-col gap-2 rounded border border-[#8a3a28]/60 bg-[#efe0c0] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className={TEXT}>
          Це людина дона Енріке. Якщо відпливе сама, таємниця втратить {SPY_LOSS}. Якщо вислати, то
          разом із товаром.
        </p>
        <button
          type="button"
          onClick={onExpel}
          className={`${SEAL_BUTTON} min-h-11 shrink-0 whitespace-nowrap`}
        >
          Вислати шпигуна
        </button>
      </div>
    )}
    <p className={TEXT}>
      Кожен лишає {MOORING_FEE} дукатів за причал. Гроші чекають на тебе, коли сходиш на берег.
    </p>
    <ForeignMerchant game={game} onBuy={onBuy} />
  </Panel>
)

/** How much is moved at one touch; the last takes everything there is. */
const LOTS = [100, 1000, 10_000, Infinity] as const

const lotName = (lot: number): string => (Number.isFinite(lot) ? formatAmount(lot) : 'Усе')

type BankViewProps = {
  game: GameState
  /** Into the chest, or out of it when the amount is negative. */
  onMove: (amount: number) => void
}

/** The counting table: the captain's purse on one side, the chest on the other. */
export const BankView = ({ game, onMove }: BankViewProps) => {
  const [lot, setLot] = useState<number>(1000)
  const purse = Math.max(0, Math.floor(game.player.gold))
  const saved = homeSavings(game.bank)
  const toChest = Math.min(lot, purse)
  const toPurse = Math.min(lot, saved)
  const yearly = Math.round(saved * HOME_BANK_RATE)
  return (
    <article className="flex min-h-0 flex-1 shrink-0 flex-col gap-3 font-sans short:flex-row">
      <div className="relative min-h-60 flex-1 overflow-hidden rounded border-2 border-[#5a3a20] bg-[#3d2a1a] sm:min-h-[27rem] short:min-h-0">
        <CountingTable />
        <div className="absolute inset-0 grid grid-cols-2">
          <Heap
            name="Гаманець"
            amount={purse}
            hint={toChest > 0 ? `Покласти ${formatAmount(toChest)}` : 'Порожньо'}
            isOff={toChest <= 0}
            onMove={() => onMove(toChest)}
          >
            <PurseFigure amount={purse} />
          </Heap>
          <Heap
            name="Скриня"
            amount={saved}
            hint={toPurse > 0 ? `Забрати ${formatAmount(toPurse)}` : 'Порожньо'}
            isOff={toPurse <= 0}
            onMove={() => onMove(-toPurse)}
          >
            <ChestFigure amount={saved} />
          </Heap>
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2.5 short:w-[38%] short:justify-center">
        <div role="group" aria-label="Скільки перекласти" className="grid grid-cols-4 gap-1.5">
          {LOTS.map((each) => (
            <button
              key={each}
              type="button"
              aria-pressed={lot === each}
              onClick={() => setLot(each)}
              className={`${INK_BUTTON} min-h-11 px-1! whitespace-nowrap tabular-nums ${
                lot === each ? 'border-[#5a3a20]! bg-[#e2cd9a]!' : ''
              }`}
            >
              {lotName(each)}
            </button>
          ))}
        </div>
        <p className={TEXT}>
          {saved > 0
            ? `За рік скриня дасть ${formatDucats(yearly)}, це ${formatShare(HOME_BANK_RATE)}. Забрати можна будь-якого дня.`
            : `Скриня росте на ${formatShare(HOME_BANK_RATE)} за рік. Торкнися гаманця, щоб покласти гроші.`}
        </p>
        <Quote line={BUILDING_TEXT.bank.line} className="short:hidden" />
      </div>
    </article>
  )
}

const formatShare = (share: number): string => `${Math.round(share * 100)}%`

type HeapProps = {
  name: string
  amount: number
  hint: string
  isOff: boolean
  onMove: () => void
  children: ReactNode
}

/** One side of the table, to touch: its money goes to the other side. */
const Heap = ({ name, amount, hint, isOff, onMove, children }: HeapProps) => (
  <button
    type="button"
    onClick={onMove}
    disabled={isOff}
    className="group flex flex-col items-center justify-between p-2.5 text-center outline-none focus-visible:ring-4 focus-visible:ring-[#e8c66e] focus-visible:ring-inset sm:p-4 short:p-2"
  >
    <span className="rounded border border-[#b89a6a] bg-[#f6ecd6] px-3 py-1 font-serif leading-tight shadow">
      <span className="block text-sm text-stone-600">{name}</span>
      <b className="block text-lg whitespace-nowrap text-stone-900 tabular-nums sm:text-2xl short:text-lg!">
        {formatAmount(amount)}
      </b>
    </span>
    <span className="mt-auto block w-full max-w-72 pb-3 short:max-w-52 short:pb-1">{children}</span>
    <span className="rounded border border-[#e2bd62] bg-[#5a3a20] px-3 py-2 text-sm font-semibold whitespace-nowrap text-[#f6ecd6] shadow group-active:scale-95 group-disabled:opacity-60 sm:text-base short:py-1.5">
      {hint}
    </span>
  </button>
)

/** Coins in a heap: a row more for every tenfold of the sum. */
const heapOf = (amount: number): { x: number; y: number }[] => {
  const rows = amount > 0 ? Math.min(6, Math.max(1, Math.floor(Math.log10(amount)))) : 0
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: rows + 2 - row }, (_, i) => ({
      x: (i - (rows + 1 - row) / 2) * 17,
      y: -row * 9,
    })),
  ).flat()
}

const Coins = ({ amount, x, y }: { amount: number; x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    {heapOf(amount).map((coin) => (
      <g key={`${coin.x}:${coin.y}`} transform={`translate(${coin.x} ${coin.y})`}>
        <ellipse cy="3.5" rx="11" ry="5.5" fill="#8a6420" />
        <ellipse rx="11" ry="5.5" fill="#dcb45c" stroke="#a87c2c" strokeWidth="1" />
        <ellipse rx="6.5" ry="3" fill="none" stroke="#b88a34" strokeWidth="1" />
      </g>
    ))}
  </g>
)

/** The painted table under the two sides, with a candle and a ledger. */
const CountingTable = () => (
  <svg
    viewBox="0 0 640 360"
    preserveAspectRatio="xMidYMid slice"
    className="absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="isle-bank-light" cx="0.5" cy="0.35" r="0.8">
        <stop offset="0" stopColor="#ffdf9a" stopOpacity="0.55" />
        <stop offset="0.6" stopColor="#c08a48" stopOpacity="0.1" />
        <stop offset="1" stopColor="#140a04" stopOpacity="0.55" />
      </radialGradient>
    </defs>
    <rect width="640" height="360" fill="#6b5a44" />
    {[0, 1, 2, 3, 4].map((row) => (
      <g key={row} stroke="#4f4232" strokeWidth="2" fill="none">
        <path d={`M0 ${row * 30 + 28}H640`} />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${i * 76 + (row % 2) * 38} ${row * 30 - 2}v30`} />
        ))}
      </g>
    ))}
    <path d="M0 176H640V360H0Z" fill="#7a5232" />
    <path d="M0 176H640V188H0Z" fill="#9a6e44" />
    {[214, 250, 292, 336].map((y) => (
      <path
        key={y}
        d={`M0 ${y}Q160 ${y - 6} 320 ${y}T640 ${y}`}
        stroke="#5e3c22"
        strokeWidth="1.5"
        fill="none"
      />
    ))}
    {/* The candle and the book. */}
    <g transform="translate(318 200)">
      <ellipse cy="14" rx="22" ry="6" fill="#8a6440" />
      <rect x="-6" y="-34" width="12" height="46" fill="#efe3c4" />
      <path d="M0 -56Q8 -44 0 -36Q-8 -44 0 -56Z" fill="#ffd77a" />
    </g>
    <path d="M280 268L330 256L380 268L330 282Z" fill="#efe1bd" stroke="#5a3a20" strokeWidth="2" />
    <path
      d="M330 256V282M292 268L322 262M294 273L324 267M340 262L368 269M338 267L364 274"
      stroke="#8a6440"
      strokeWidth="1.4"
    />
    <rect width="640" height="360" fill="url(#isle-bank-light)" />
  </svg>
)

/** The purse, untied, its gold spilling out. */
const PurseFigure = ({ amount }: { amount: number }) => (
  <svg viewBox="0 0 270 190" className="w-full" aria-hidden="true">
    <g transform="translate(100 70)">
      <ellipse cy="34" rx="62" ry="10" fill="#2a1a0e" opacity="0.35" />
      <path
        d="M-50 20Q-58 -14 -20 -30L-24 -46Q0 -38 24 -46L20 -30Q58 -14 50 20Q44 38 0 38T-50 20Z"
        fill="#7d5a3c"
        stroke="#3f2816"
        strokeWidth="2.5"
      />
      <path d="M-21 -30Q0 -22 21 -30" stroke="#c9a45a" strokeWidth="4" fill="none" />
    </g>
    <Coins amount={amount} x={196} y={106} />
  </svg>
)

/** The open chest. */
const ChestFigure = ({ amount }: { amount: number }) => (
  <svg viewBox="0 0 260 190" className="w-full" aria-hidden="true">
    <g transform="translate(130 110)">
      <ellipse cy="62" rx="124" ry="12" fill="#2a1a0e" opacity="0.35" />
      <path
        d="M-104 -12L-96 -72Q0 -98 96 -72L104 -12Z"
        fill="#4e321c"
        stroke="#2a180c"
        strokeWidth="3"
      />
      <path d="M-88 -16L-82 -62Q0 -84 82 -62L88 -16Z" fill="#35210f" />
      <path d="M-104 -12H104V4H-104Z" fill="#20130a" />
    </g>
    <Coins amount={amount} x={130} y={116} />
    <g transform="translate(130 110)">
      <path d="M-108 4H108L102 60H-102Z" fill="#6b4527" stroke="#2a180c" strokeWidth="3" />
      <path d="M-70 4V60M70 4V60" stroke="#8b8577" strokeWidth="9" />
      <rect
        x="-15"
        y="6"
        width="30"
        height="30"
        rx="3"
        fill="#a89d86"
        stroke="#4a4234"
        strokeWidth="2"
      />
      <circle cy="17" r="4" fill="#241c14" />
      <path d="M0 19V28" stroke="#241c14" strokeWidth="3" />
    </g>
  </svg>
)
