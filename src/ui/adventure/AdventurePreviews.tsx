import { useState, type ReactNode } from 'react'
import { DIVES, LOADS } from '../../data/galleon.ts'
import { kindOf, type DiveRun, type LoadId } from '../../engine/diving.ts'
import { boardingOf } from '../../engine/dutchman.ts'
import type { DeckRun } from '../../engine/ghostDeck.ts'
import { tollOf, type StormRun } from '../../engine/stormGame.ts'
import { shareOf, type WhaleRun } from '../../engine/whaleback.ts'
import { BoardingGame } from '../dutchman/BoardingGame.tsx'
import { formatDucats } from '../format.ts'
import { DiveGame } from '../galleon/DiveGame.tsx'
import { StormGame } from '../storm/StormGame.tsx'
import { PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { WhaleGame } from '../whale/WhaleGame.tsx'

/**
 * The live adventures on pages of their own (address ending in ?dive, ?whale, ?dutchman or ?storm),
 * for trying them without waiting to meet one. Nothing here touches a saved game.
 */

/** A chest of a captain some way up the ladder, and as many pounds as it would buy. */
const CHEST = 10_000
const POUNDS = 170

const Report = ({
  title,
  children,
  onAgain,
}: {
  title: string
  children: ReactNode
  onAgain: () => void
}) => (
  <div className="fixed inset-0 flex items-center justify-center bg-[#5f736d] p-4 font-serif">
    <section
      className={`${PARCHMENT_CARD} flex w-full max-w-sm flex-col gap-3 px-4 py-4 text-center`}
    >
      <h2 className="text-xl font-bold text-stone-900">{title}</h2>
      <p className="text-stone-700">{children}</p>
      <button type="button" autoFocus onClick={onAgain} className={`${SEAL_BUTTON} mx-auto w-44`}>
        Далі
      </button>
    </section>
  </div>
)

const worthOf = (loads: readonly LoadId[]): number =>
  Math.round(loads.reduce((sum, id) => sum + LOADS[kindOf(id)].share, 0) * CHEST)

const FIRST = { seed: 1650, dive: 0, chain: 1, raised: [] as readonly LoadId[] }

export const DivePreview = () => {
  const [setup, setSetup] = useState(FIRST)
  const [over, setOver] = useState<DiveRun | undefined>(undefined)
  if (!over)
    return (
      <DiveGame
        key={`${setup.seed}-${setup.dive}`}
        setup={setup}
        worthOf={worthOf}
        onFinish={setOver}
        onCannotShow={() => undefined}
      />
    )
  const raised = over.end === 'parted' ? setup.raised : [...setup.raised, ...over.stowed]
  const isLast = over.end === 'parted' || setup.dive + 1 >= DIVES || over.loads.length === 0
  return (
    <Report
      title={over.end === 'parted' ? 'Ланцюг обірвався!' : 'Дзвін на палубі'}
      onAgain={() => {
        setOver(undefined)
        setSetup(
          isLast
            ? { ...FIRST, seed: setup.seed + 7919 }
            : { ...setup, dive: setup.dive + 1, chain: over.chain, raised },
        )
      }}
    >
      Піднято: {formatDucats(worthOf(raised))}. {over.drowned && 'Один нирець не виринув.'}
    </Report>
  )
}

export const WhalePreview = () => {
  const [seed, setSeed] = useState(1650)
  const [over, setOver] = useState<WhaleRun | undefined>(undefined)
  if (!over)
    return (
      <WhaleGame
        key={seed}
        seed={seed}
        pounds={POUNDS}
        onFinish={setOver}
        onCannotShow={() => undefined}
      />
    )
  return (
    <Report
      title={over.end === 'swept' ? 'Острів пірнув!' : 'Відпливли вчасно'}
      onAgain={() => {
        setOver(undefined)
        setSeed(seed + 7919)
      }}
    >
      В шлюпці: {Math.round(POUNDS * shareOf(over))} фунтів амбри
      {over.end === 'swept' && ', половину забрало море'}.
    </Report>
  )
}

export const BoardingPreview = () => {
  const [seed, setSeed] = useState(1650)
  const [over, setOver] = useState<DeckRun | undefined>(undefined)
  if (!over)
    return <BoardingGame key={seed} seed={seed} onFinish={setOver} onCannotShow={() => undefined} />
  const { share, end, hasLantern } = boardingOf(over)
  return (
    <Report
      title={end === 'left' ? 'Корабель розтанув' : 'Ледве врятувалися'}
      onAgain={() => {
        setOver(undefined)
        setSeed(seed + 7919)
      }}
    >
      У торбі {Math.round(share * 100)}% листів
      {end !== 'left' && ', решта розмокла'}. {hasLantern && 'Ліхтар голландця твій!'}
    </Report>
  )
}

/** A fluyt in good repair with a usual crew, and a hundred tons of one good in her hold. */
const STORM_STAKE = { hull: 110, hullNow: 110, sailors: 36, goods: 100 }

export const StormPreview = () => {
  const [seed, setSeed] = useState(1650)
  const [over, setOver] = useState<StormRun | undefined>(undefined)
  if (!over)
    return (
      <StormGame
        key={seed}
        seed={seed}
        shipType="fluyt"
        stake={STORM_STAKE}
        onFinish={setOver}
        onCannotShow={() => undefined}
      />
    )
  const toll = tollOf(over, STORM_STAKE)
  const strikes = over.met.filter(({ struck }) => struck).length
  return (
    <Report
      title={strikes === 0 ? 'Шторм позаду, корабель цілий!' : 'Шторм позаду'}
      onAgain={() => {
        setOver(undefined)
        setSeed(seed + 7919)
      }}
    >
      {strikes === 0
        ? 'Жодна хвиля не дістала корабель.'
        : `Пропущено хвиль: ${strikes} з ${over.met.length}. Корпус −${toll.hull}, моряки −${toll.sailors}, товар −${toll.goods}.`}
    </Report>
  )
}
