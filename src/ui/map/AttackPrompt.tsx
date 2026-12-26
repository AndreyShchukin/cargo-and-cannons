import { useEscape } from '../useEscape.ts'
import { SHIP_ARMS, WANTED_DAYS } from '../../data/battle.ts'
import { LADEN_LOAD, NPCS, type NpcId } from '../../data/fleet.ts'
import { GOODS } from '../../data/goods.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { foeOf, sailingSpeed, type GameState } from '../../state/game.ts'
import { CaptainNote } from './CaptainNote.tsx'
import { INK_BUTTON, LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { Compare } from './EncounterCard.tsx'
import { capitalized } from './fleetView.ts'

type AttackPromptProps = {
  game: GameState
  target: NpcId
  onAttack: () => void
  onCancel: () => void
}

/** What the lookout makes of a merchant's cargo from how she sits in the water. */
const loadSeen = (load: number | undefined): string | undefined => {
  if (load === undefined) return undefined
  if (load === 0) return 'Сидить високо у воді: йде порожняком.'
  if (load >= LADEN_LOAD) return 'Сидить низько у воді: трюм, схоже, забитий доверху.'
  return 'Осідає не надто глибоко: трюм, на око, заповнений частково.'
}

const KIND_COLUMN = { trader: 'Купець', pirate: 'Пірати', navy: 'Військові' } as const

/** Before giving chase: who she is, how she is armed, and what attacking her will cost. */
export const AttackPrompt = ({ game, target, onAttack, onCancel }: AttackPromptProps) => {
  useEscape(onCancel)
  const spec = NPCS[target]
  const arms = SHIP_ARMS[target]
  const isCrime = spec.kind !== 'pirate'
  const isFaster = spec.speed > sailingSpeed(game)
  const ship = game.fleet.find(({ id }) => id === target)
  const lookout = ship?.freight
    ? `Галеон срібного флоту: у трюмі ${GOODS[ship.freight].name.toLowerCase()}.`
    : spec.kind === 'trader' && ship
      ? loadSeen(ship.load)
      : undefined
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-stone-900/40 safe-p-3">
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="attack-title"
        className={`${PARCHMENT_CARD} sea-event-in flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto px-4 py-4 font-serif`}
      >
        <header className="text-center">
          <h2 id="attack-title" className="text-2xl font-bold text-stone-900">
            Напасти?
          </h2>
          <p className="text-stone-700 italic">
            {capitalized(spec.name)}
            {'crew' in spec ? `, ${spec.crew}` : ', мирний купець'}.
          </p>
        </header>
        <Compare
          foe={KIND_COLUMN[spec.kind]}
          rows={[
            ['Гармати', game.ship.cannons, arms.cannons],
            ['Команда', game.crew.sailors, arms.crew],
            ['Корпус', game.ship.hull, SHIP_TYPES[spec.type].hull],
            ['Швидкість', sailingSpeed(game), spec.speed],
          ]}
        />
        <CaptainNote game={game} ship={ship ?? foeOf(game, target)} />
        {lookout && <p className="text-center text-stone-700 italic">{lookout}</p>}
        {isCrime && (
          <p
            role="alert"
            className={`rounded border border-[#8a3a1e]/40 bg-[#8a3a1e]/5 px-3 py-2 font-sans text-sm font-semibold ${LOSS_TEXT}`}
          >
            {spec.kind === 'trader'
              ? 'Це мирний купець. Нападеш, і військові кораблі '
              : 'Це військовий корабель. Нападеш, і флоти '}
            {WANTED_DAYS} днів полюватимуть на тебе, як на пірата.
          </p>
        )}
        <p className="font-sans text-sm text-stone-600">
          Корабель піде навздогін, а бій почнеться, коли наздоженеш.
          {isFaster && ' Вона швидша за тебе: можеш і не наздогнати.'}
        </p>
        <div className="grid grid-cols-2 gap-2 font-sans">
          <button type="button" onClick={onCancel} className={`${INK_BUTTON} py-2!`}>
            Відмінити
          </button>
          <button type="button" onClick={onAttack} autoFocus className={SEAL_BUTTON}>
            Напасти
          </button>
        </div>
      </article>
    </div>
  )
}
