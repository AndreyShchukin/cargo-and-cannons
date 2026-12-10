import { useEffect, useRef, useState, type ReactNode } from 'react'
import { SHIP_ARMS } from '../../data/battle.ts'
import { NPCS, type NpcKind } from '../../data/fleet.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import {
  escapeOdds,
  fleeChance,
  kindOf,
  ordersAt,
  repairLimit,
  SHOTS,
  type Battle,
  type Encounter,
  type Order,
  type RoundReport,
  type Shot,
} from '../../engine/battle.ts'
import { prowessOf } from '../../engine/career.ts'
import { chargesOf } from '../../engine/supplies.ts'
import { RANGES, WANTED_DAYS, type Range } from '../../data/battle.ts'
import { GOODS } from '../../data/goods.ts'
import { tributeFor, type GameState } from '../../state/game.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { NPC_LOOKS, PLAYER_LOOK } from '../ships/shipLooks.ts'
import { BattleScene, ROUND_MS, type SceneShip } from './BattleScene.tsx'
import { INK_BUTTON, LOSS_TEXT, GAIN_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'

/** How the card names the other side, by who sails her. */
type FoeWords = {
  /** «Пірати»: they, at the start of a sentence. */
  they: string
  /** «піратів»: of them. */
  of: string
  /** «піратам»: to them. */
  to: string
}

const FOE_WORDS = {
  pirate: { they: 'Пірати', of: 'піратів', to: 'піратам' },
  trader: { they: 'Купці', of: 'купців', to: 'купцям' },
  navy: { they: 'Військові', of: 'військових', to: 'військовим' },
} as const satisfies Record<NpcKind, FoeWords>

/** What the player can do when pirates come alongside. */
export type PirateActions = {
  flee: () => void
  payOff: () => void
  fight: () => void
  /** One round with the captain's order; a volley carries how well it was timed on the roll. */
  round: (order: Order, aim?: number) => void
  close: () => void
}

type EncounterCardProps = { game: GameState; encounter: Encounter; actions: PirateActions }

/** Pirates alongside: the choice, then the battle round by round, then what came of it. */
export const EncounterCard = ({ game, encounter, actions }: EncounterCardProps) => {
  const { battle } = encounter
  const rounds = battle?.log.length ?? 0
  const isPlaying = useRoundPlaying(rounds)
  const isOver = battle?.end !== undefined && !isPlaying
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-stone-900/40 p-3">
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="encounter-title"
        className={`${PARCHMENT_CARD} sea-event-in flex max-h-full w-full max-w-lg flex-col gap-3 overflow-y-auto px-4 py-4 font-serif`}
      >
        {!battle && <Challenge game={game} encounter={encounter} actions={actions} />}
        {battle && !isOver && (
          <Fight
            game={game}
            battle={battle}
            fledFailed={encounter.fledFailed}
            isOurAttack={encounter.ourAttack === true}
            isPlaying={isPlaying}
            actions={actions}
          />
        )}
        {battle && isOver && (
          <Aftermath game={game} battle={battle} encounter={encounter} onClose={actions.close} />
        )}
      </article>
    </div>
  )
}

/** True while the newest round still plays out on the scene: the orders wait for it. */
const useRoundPlaying = (rounds: number): boolean => {
  const [shown, setShown] = useState(rounds)
  useEffect(() => {
    if (rounds <= shown) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setShown(rounds), reduced ? 500 : ROUND_MS)
    return () => window.clearTimeout(timer)
  }, [rounds, shown])
  return rounds > shown
}

/** The player's ship as the battle scene draws her. */
const ourShip = (game: GameState): SceneShip => ({
  type: game.ship.type,
  look: PLAYER_LOOK,
  hullShare: game.ship.hull / SHIP_TYPES[game.ship.type].hull,
  rigging: game.encounter?.battle?.rigging ?? 1,
  cannons: game.ship.cannons,
})

/** The other ship, with what is left of her hull and guns. */
const theirShip = (battle: Battle | undefined, foe: Encounter['foe']): SceneShip => {
  const spec = NPCS[foe]
  const maxHull = SHIP_TYPES[spec.type].hull
  return {
    type: spec.type,
    look: NPC_LOOKS[spec.kind],
    hullShare: battle ? battle.enemy.hull / maxHull : 1,
    rigging: battle ? battle.enemy.rigging : 1,
    cannons: battle ? battle.enemy.cannons : SHIP_ARMS[foe].cannons,
  }
}

type ChallengeProps = { game: GameState; encounter: Encounter; actions: PirateActions }

const Challenge = ({ game, encounter, actions }: ChallengeProps) => {
  const spec = NPCS[encounter.foe]
  const isNavy = spec.kind === 'navy'
  const chance = fleeChance(encounter.foe, game.shipSpeed, game.crew, prowessOf(game.career))
  const due = tributeFor(game)
  const crew = 'crew' in spec ? spec.crew : FOE_WORDS[spec.kind].they.toLowerCase()
  return (
    <>
      <header className="text-center">
        <h2 id="encounter-title" className="text-2xl font-bold text-stone-900">
          {isNavy ? 'Військовий корабель!' : 'Пірати!'}
        </h2>
        <p className="text-stone-700 italic">
          {isNavy
            ? `Тебе розшукують за напад на мирні кораблі: ${crew} наказують спустити вітрила. Це ${spec.name}.`
            : `Чорний прапор на обрії: ${crew} наздоганяють тебе. Це ${spec.name}.`}
        </p>
      </header>
      <BattleScene ours={ourShip(game)} theirs={theirShip(undefined, encounter.foe)} range="near" />
      <Compare
        foe={FOE_WORDS[spec.kind].they}
        rows={[
          ['Гармати', game.ship.cannons, SHIP_ARMS[encounter.foe].cannons],
          ['Команда', game.crew.sailors, SHIP_ARMS[encounter.foe].crew],
          ['Корпус', game.ship.hull, SHIP_TYPES[spec.type].hull],
          ['Швидкість', game.shipSpeed, spec.speed],
        ]}
      />
      <div className="flex flex-col gap-2 font-sans">
        <button type="button" onClick={actions.fight} className={`${SEAL_BUTTON} w-full`}>
          Битися
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={actions.flee} className={`${INK_BUTTON} py-2!`}>
            Тікати · {Math.round(chance * 100)}%
          </button>
          <button
            type="button"
            onClick={actions.payOff}
            className={`${INK_BUTTON} inline-flex items-center justify-center gap-1 py-2! whitespace-nowrap`}
          >
            {isNavy ? 'Штраф' : 'Відкупитися'} <Coin className="h-4 w-4" />
            {formatAmount(due)}
          </button>
        </div>
        <p className="text-center text-xs text-stone-500">
          {isNavy
            ? 'Сплатиш штраф, і військові перестануть на тебе полювати.'
            : due > game.player.gold
              ? 'Золота не вистачить: решту пірати візьмуть товаром.'
              : 'Пірати хочуть чверть твого золота й вантажу, але не більше тисячі.'}
        </p>
      </div>
    </>
  )
}

type FightProps = {
  game: GameState
  battle: Battle
  fledFailed: boolean | undefined
  isOurAttack: boolean
  isPlaying: boolean
  actions: PirateActions
}

const RANGE_NAME = {
  far: 'далеко',
  near: 'близько',
  alongside: 'борт до борту',
} as const satisfies Record<Range, string>

const ORDER_NAME = {
  round: 'Ядра',
  chain: 'Книпелі',
  grape: 'Картеч',
  close: 'Зблизитися',
  open: 'Відійти',
  board: 'Абордаж',
  flee: 'Тікати',
  repair: 'Латати',
} as const satisfies Record<Order, string>

const ORDER_HINT = {
  round: 'б’ють корпус; зблизька сильніше, здалеку слабше',
  chain: 'рвуть вітрила: ворог повільніший, йому важче втекти чи наздогнати',
  grape: 'косить команду перед абордажем; лише зблизька',
  close: 'на крок ближче; хто швидший, той і вирішує',
  open: 'на крок далі; корабель у русі не стріляє, але в нього важче влучити',
  board: 'лише борт до борту; вирішує команда, легше, коли ворог біля гармат',
  flee: 'лише здалеку; шанс залежить від швидкості й цілих вітрил',
  repair: `раунд без стрільби й руху, зате теслі латають корпус і вітрила; лише кілька разів за бій, не борт до борту`,
} as const satisfies Record<Order, string>

/** What the player did, said to her: «ти б’єш ядрами». */
const OUR_DEED = {
  round: 'б’єш ядрами',
  chain: 'б’єш книпелями по вітрилах',
  grape: 'сиплеш картеччю',
  close: 'йдеш на зближення',
  open: 'відходиш',
  board: 'кидаєш команду на абордаж',
  flee: 'тікаєш',
  repair: 'латаєш пробоїни',
} as const satisfies Record<Order, string>

/** What the other crew did: «пірати йдуть на зближення». */
const THEIR_DEED = {
  round: 'б’ють ядрами',
  chain: 'б’ють книпелями по вітрилах',
  grape: 'сиплють картеччю',
  close: 'йдуть на зближення',
  open: 'відходять',
  board: 'кидаються на абордаж',
  flee: 'тікають',
  repair: 'латають пробоїни',
} as const satisfies Record<Order, string>

/** What the lookout makes of the other ship's deck: «здається, вони …». */
const LOOKOUT_SAYS = {
  round: 'викочують гармати під ядра',
  chain: 'заряджають книпелі, ціляться у вітрила',
  grape: 'заряджають картеч',
  close: 'перекладають кермо до нас',
  open: 'відвертають',
  board: 'готують абордажні гаки',
  flee: 'ставлять усі вітрила, щоб утекти',
  repair: 'латають пробоїни',
} as const satisfies Record<Order, string>

const Fight = ({ game, battle, fledFailed, isOurAttack, isPlaying, actions }: FightProps) => {
  const spec = NPCS[battle.foe]
  const words = FOE_WORDS[spec.kind]
  const last = battle.log[battle.log.length - 1]
  const allowed = ordersAt(battle.range)
  const prowess = prowessOf(game.career)
  const escape = escapeOdds(battle, game.shipSpeed, game.crew, prowess)
  const [aiming, setAiming] = useState<Shot | undefined>(undefined)
  const repairsLeft = repairLimit(prowess) - (battle.repairs ?? 0)
  const charges = chargesOf(game.stores, game.ship.cannons)
  const fire = (shot: Shot, aim: number) => {
    setAiming(undefined)
    actions.round(shot, aim)
  }
  return (
    <>
      <header className="flex items-baseline justify-between gap-2">
        <h2 id="encounter-title" className="text-xl font-bold text-stone-900">
          Бій: {spec.name}
        </h2>
        <span className="shrink-0 font-sans text-sm whitespace-nowrap text-stone-600 tabular-nums">
          Раунд {Math.min(battle.round + 1, battle.maxRounds)} з {battle.maxRounds}
        </span>
      </header>
      <BattleScene
        key={battle.log.length}
        ours={ourShip(game)}
        theirs={theirShip(battle, battle.foe)}
        range={battle.range}
        round={last}
      />
      <RangeBar range={isPlaying && last ? last.from : battle.range} />
      <div className="grid grid-cols-2 gap-3 font-sans text-sm">
        <SideStatus
          title={`«${game.captain.shipName}»`}
          hull={game.ship.hull}
          maxHull={SHIP_TYPES[game.ship.type].hull}
          cannons={game.ship.cannons}
          sailors={game.crew.sailors}
          rigging={battle.rigging}
        />
        <SideStatus
          title={words.they}
          hull={battle.enemy.hull}
          maxHull={SHIP_TYPES[spec.type].hull}
          cannons={battle.enemy.cannons}
          sailors={battle.enemy.sailors}
          rigging={battle.enemy.rigging}
        />
      </div>
      <p className="min-h-10 rounded border border-amber-900/20 bg-[#fbf5e4]/70 px-3 py-2 font-sans text-sm text-stone-700">
        {last
          ? isPlaying
            ? describeOrders(last, words)
            : describeRound(last, words)
          : fledFailed
            ? `Втекти не вдалося: ${words.they.toLowerCase()} вже поруч.`
            : isOurAttack
              ? `Ти наздогнав їх. ${words.they} готуються до бою. Твій наказ?`
              : `${words.they} йдуть на зближення. Твій наказ?`}
      </p>
      {battle.hint && !isPlaying && (
        <p className="font-sans text-sm text-stone-600 italic">
          Марсовий: «Здається, {words.they.toLowerCase()} {LOOKOUT_SAYS[battle.hint]}».
        </p>
      )}
      {aiming ? (
        <AimPanel
          shot={aiming}
          onFire={(aim) => fire(aiming, aim)}
          onBack={() => setAiming(undefined)}
        />
      ) : (
        <>
          <section className="flex flex-col gap-1.5 font-sans" aria-label="Вогонь">
            <h3 className="flex justify-between text-xs tracking-wide text-stone-500 uppercase">
              Вогонь
              {game.ship.cannons > 0 && (
                <span className={`normal-case ${charges === 0 ? LOSS_TEXT : ''}`}>
                  {charges === 0
                    ? 'Зарядів немає'
                    : `Зарядів ${formatAmount(charges)}, на ${formatAmount(Math.ceil(charges / game.ship.cannons))} залп.`}
                </span>
              )}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {SHOTS.map((shot) => (
                <OrderButton
                  key={shot}
                  order={shot}
                  disabled={
                    isPlaying || !allowed.includes(shot) || game.ship.cannons === 0 || charges === 0
                  }
                  onClick={() => (prefersStillness() ? actions.round(shot) : setAiming(shot))}
                />
              ))}
            </div>
          </section>
          <section className="flex flex-col gap-1.5 font-sans" aria-label="Накази">
            <h3 className="text-xs tracking-wide text-stone-500 uppercase">Накази</h3>
            <div className="grid grid-cols-2 gap-2">
              {battle.range === 'alongside' ? (
                <OrderButton
                  order="board"
                  disabled={isPlaying}
                  onClick={() => actions.round('board')}
                />
              ) : (
                <OrderButton
                  order="close"
                  disabled={isPlaying}
                  onClick={() => actions.round('close')}
                />
              )}
              {battle.range === 'far' ? (
                <OrderButton
                  order="flee"
                  disabled={isPlaying}
                  onClick={() => actions.round('flee')}
                  note={`${Math.round(escape * 100)}%`}
                />
              ) : (
                <OrderButton
                  order="open"
                  disabled={isPlaying}
                  onClick={() => actions.round('open')}
                />
              )}
              <div className="col-span-2">
                <OrderButton
                  order="repair"
                  disabled={isPlaying || repairsLeft <= 0 || !allowed.includes('repair')}
                  onClick={() => actions.round('repair')}
                  note={`ще ${repairsLeft}`}
                />
              </div>
            </div>
          </section>
        </>
      )}
      <details className="font-sans text-xs text-stone-500">
        <summary className="cursor-pointer text-stone-600">Як це працює</summary>
        <ul className="mt-1 flex flex-col gap-0.5">
          {(Object.keys(ORDER_HINT) as Order[]).map((order) => (
            <li key={order}>
              <span className="font-semibold text-stone-600">{ORDER_NAME[order]}</span>{' '}
              {ORDER_HINT[order]}
            </li>
          ))}
          <li>
            Спершу стріляють гармати, потім кораблі рухаються, потім іде абордаж. Хто рухається, той
            не стріляє.
          </li>
          <li>
            Після вибору снаряда тисни «Вогонь!», коли палуба рівна: влучиш на третину сильніше, а в
            найгірший момент на третину слабше.
          </li>
          <li>Марсовий підказує, що задумав ворог, але десь раз на три помиляється.</li>
        </ul>
      </details>
    </>
  )
}

const prefersStillness = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** One full roll of the deck, port to starboard and back, in milliseconds. */
const ROLL_MS = 1700

type AimPanelProps = { shot: Shot; onFire: (aim: number) => void; onBack: () => void }

/**
 * The gun captain waits on the roll: the mark swings with the deck, and a
 * volley fired as it passes the middle hits hardest.
 */
const AimPanel = ({ shot, onFire, onBack }: AimPanelProps) => {
  const mark = useRef<HTMLSpanElement>(null)
  const started = useRef(0)
  useEffect(() => {
    started.current = performance.now()
    let frame = 0
    const swing = () => {
      const tilt = rollAt(performance.now() - started.current)
      if (mark.current) mark.current.style.left = `${50 + tilt * 46}%`
      frame = requestAnimationFrame(swing)
    }
    frame = requestAnimationFrame(swing)
    return () => cancelAnimationFrame(frame)
  }, [])
  const fire = () => onFire(1 - Math.abs(rollAt(performance.now() - started.current)))
  return (
    <section className="flex flex-col gap-2 font-sans" aria-label="Приціл">
      <p className="text-sm text-stone-700">
        {ORDER_NAME[shot]}: тисни «Вогонь!», коли палуба рівна.
      </p>
      <button
        type="button"
        onClick={fire}
        className="relative h-10 w-full overflow-hidden rounded border border-amber-900/40 bg-[#fbf5e4]"
        aria-label="Позначка гойдається з палубою"
      >
        <span className="absolute inset-y-0 left-[38%] w-[24%] bg-[#4f6b2a]/25" />
        <span className="absolute inset-y-0 left-1/2 w-px bg-[#4f6b2a]" />
        <span
          ref={mark}
          className="absolute top-1 bottom-1 w-2 -translate-x-1/2 rounded-full bg-[#5a3a1c]"
        />
      </button>
      <div className="grid grid-cols-[1fr_2fr] gap-2">
        <button type="button" onClick={onBack} className={`${INK_BUTTON} py-2!`}>
          Назад
        </button>
        <button type="button" onClick={fire} autoFocus className={`${SEAL_BUTTON} w-full`}>
          Вогонь!
        </button>
      </div>
    </section>
  )
}

/** How far the deck leans at this moment of the roll: −1 to 1, level at 0. */
const rollAt = (elapsed: number): number => Math.sin((elapsed / ROLL_MS) * 2 * Math.PI)

/** The three ranges as a strip of marks, the current one inked in. */
const RangeBar = ({ range }: { range: Range }) => (
  <div className="font-sans text-xs text-stone-600">
    <ol className="grid grid-cols-3 gap-1" aria-label="Відстань">
      {RANGES.map((step) => (
        <li
          key={step}
          className={`rounded px-1 py-0.5 text-center whitespace-nowrap ${
            step === range
              ? 'bg-[#5a3a1c] font-semibold text-amber-100'
              : 'border border-amber-900/20 text-stone-500'
          }`}
        >
          {RANGE_NAME[step]}
        </li>
      ))}
    </ol>
  </div>
)

type OrderButtonProps = {
  order: Order
  disabled: boolean
  onClick: () => void
  /** A short figure beside the name, such as the chance of getting away. */
  note?: string
}

const OrderButton = ({ order, disabled, onClick, note }: OrderButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={ORDER_HINT[order]}
    className={`${order === 'board' ? SEAL_BUTTON : INK_BUTTON} flex w-full items-center justify-center gap-1.5 px-2! py-2! whitespace-nowrap`}
  >
    <OrderIcon order={order} light={order === 'board'} />
    <span className="font-semibold">{ORDER_NAME[order]}</span>
    {note && <span className="text-xs tabular-nums opacity-80">{note}</span>}
  </button>
)

/** Who did what, told while the round still plays out. */
const describeOrders = (report: RoundReport, words: FoeWords): string =>
  `Ти ${OUR_DEED[report.ours]}. ${words.they} ${THEIR_DEED[report.theirs]}.`

const describeRound = (report: RoundReport, words: FoeWords): string => {
  const they = words.they
  const parts = [describeOrders(report, words)]
  const dealt = [
    report.hullDealt > 0 ? `−${report.hullDealt} корпусу` : '',
    report.riggingDealt > 0 ? `−${Math.round(report.riggingDealt * 100)}% вітрил` : '',
  ].filter(Boolean)
  const taken = [
    report.hullTaken > 0 ? `−${report.hullTaken} корпусу` : '',
    report.riggingTaken > 0 ? `−${Math.round(report.riggingTaken * 100)}% вітрил` : '',
  ].filter(Boolean)
  if (dealt.length > 0) parts.push(`Твої влучання: ${dealt.join(', ')}.`)
  if (taken.length > 0) parts.push(`Їхні влучання: ${taken.join(', ')}.`)
  if (isShotOrder(report.ours) && dealt.length === 0 && report.killed === 0)
    parts.push('Твій залп пішов у воду.')
  const { boarding, escape } = report
  if (boarding?.melee)
    parts.push(
      boarding.by === 'us'
        ? 'Обидві команди кинулися на абордаж, і в рукопашній перемогли твої!'
        : `Обидві команди кинулися на абордаж, і в рукопашній ${they.toLowerCase()} взяли гору.`,
    )
  else if (boarding?.sinking)
    parts.push('Абордаж зірвався: їхній корабель пішов на дно просто під ними.')
  else if (boarding?.slipped)
    parts.push(
      boarding.by === 'us'
        ? `${they} вивернулися з-під абордажу.`
        : 'Ти вивернувся з-під абордажу.',
    )
  else if (boarding?.by === 'us')
    parts.push(boarding.carried ? 'Абордаж вдався!' : 'Абордаж відбили.')
  else if (boarding?.by === 'them')
    parts.push(boarding.carried ? `${they} взяли тебе на абордаж.` : `Абордаж ${words.of} відбито.`)
  if (escape && !escape.made)
    parts.push(escape.by === 'us' ? 'Відірватися не вдалося.' : `${they} не змогли відірватися.`)
  if (report.lost > 0 || report.killed > 0)
    parts.push(`Втрати: твої ${report.lost}, ${words.of} ${report.killed}.`)
  if (report.repaired !== undefined)
    parts.push(
      report.repaired > 0 ? `Теслі залатали ${report.repaired} корпусу.` : 'Латати вже нічого.',
    )
  if (report.to !== report.from) parts.push(`Тепер ${RANGE_NAME[report.to]}.`)
  return parts.join(' ')
}

const isShotOrder = (order: Order): order is Shot => (SHOTS as readonly Order[]).includes(order)

type AftermathProps = {
  game: GameState
  battle: Battle
  encounter: Encounter
  onClose: () => void
}

type Ending = { title: string; story: string; won: boolean }

/** How a battle ended, told for the kind of ship fought. */
const endingOf = (end: Battle['end'], kind: NpcKind, ship: string): Ending => {
  const they = FOE_WORDS[kind].they
  switch (end) {
    case 'sunk':
      return {
        title: 'Корабель потоплено',
        story: `${ship} йде на дно, а з уламків виловлюють, що можна.`,
        won: true,
      }
    case 'captured':
      return {
        title: 'Корабель захоплено',
        story:
          kind === 'trader'
            ? 'Купці спустили прапор. Їхні гроші й частина вантажу тепер твої.'
            : `${they} здалися. Їхня скарбниця тепер твоя.`,
        won: true,
      }
    case 'beaten':
      return { title: 'Поразка', story: DEFEAT_STORY[kind], won: false }
    case 'escaped':
      return {
        title: 'Відірвався',
        story: `Вітрила напнулися, і ${they.toLowerCase()} лишилися за кормою.`,
        won: true,
      }
    default:
      return {
        title: 'Бій скінчився',
        story:
          kind === 'pirate'
            ? 'Не здобувши свого, пірати повертають і зникають за обрієм.'
            : `${they} вирвалися й зникають за обрієм.`,
        won: kind === 'pirate',
      }
  }
}

/** What a lost battle looks like, by who won it: pirates plunder, merchants punish, warships confiscate. */
const DEFEAT_STORY = {
  pirate: 'Пірати перебралися на борт і забрали, що хотіли. Добре, що живий.',
  trader:
    'Купці відбили напад і самі кинулися на твій борт. Забрали своє за зухвалість і відпустили.',
  navy: 'Військові взяли тебе на абордаж і конфіскували частину вантажу й скарбниці. Добре, що не повісили.',
} as const satisfies Record<NpcKind, string>

const DEFEAT_LOSS = {
  pirate: 'Пірати забрали половину вантажу і третину золота',
  trader: 'Купці забрали половину вантажу і третину золота як плату за напад',
  navy: 'Конфісковано половину вантажу і третину золота',
} as const satisfies Record<NpcKind, string>

const Aftermath = ({ game, battle, encounter, onClose }: AftermathProps) => {
  const spec = NPCS[battle.foe]
  const kind = kindOf(battle.foe)
  const ending = endingOf(battle.end, kind, capitalized(spec.name.split(' ')[0] ?? 'Корабель'))
  const { spoils } = encounter
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <BattleScene
        ours={ourShip(game)}
        theirs={theirShip(battle, battle.foe)}
        range={battle.range}
        finale={battle.end}
      />
      <h2
        id="encounter-title"
        className={`text-2xl font-bold ${ending.won ? GAIN_TEXT : LOSS_TEXT}`}
      >
        {ending.title}
      </h2>
      <p className="text-stone-700 italic">{ending.story}</p>
      <ul className="flex flex-col gap-1 font-sans text-sm font-semibold text-stone-800">
        {spoils && spoils.gold > 0 && <li>Здобич: {formatDucats(spoils.gold)}</li>}
        {spoils?.prize && spoils.prize.quantity > 0 && (
          <li>
            У трюм: {formatAmount(spoils.prize.quantity)} од. «{GOODS[spoils.prize.goodId].name}»
          </li>
        )}
        {spoils?.charges ? <li>Заряди з їхнього погреба: {formatAmount(spoils.charges)}</li> : null}
        {spoils?.cargoTaken && <li>{DEFEAT_LOSS[kind]}</li>}
        {encounter.ourAttack && kind !== 'pirate' && (
          <li className={LOSS_TEXT}>Військові полюватимуть на тебе {WANTED_DAYS} днів</li>
        )}
        <li className="font-normal text-stone-600">
          Раундів: {battle.log.length}. Втрати команди:{' '}
          {battle.log.reduce((sum, round) => sum + round.lost, 0)}.
        </li>
      </ul>
      <button type="button" onClick={onClose} autoFocus className={`${SEAL_BUTTON} w-40`}>
        Далі
      </button>
    </div>
  )
}

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

type CompareProps = { foe: string; rows: [string, number, number][] }

export const Compare = ({ foe, rows }: CompareProps) => (
  <table className="w-full font-sans text-sm">
    <thead>
      <tr className="text-xs tracking-wide text-stone-500 uppercase">
        <th className="text-left font-normal" />
        <th className="text-right font-normal">Ти</th>
        <th className="text-right font-normal">{foe}</th>
      </tr>
    </thead>
    <tbody>
      {rows.map(([label, ours, theirs]) => (
        <tr key={label} className="border-t border-amber-900/15">
          <td className="py-0.5 text-stone-600">{label}</td>
          <td
            className={`text-right font-semibold tabular-nums ${ours >= theirs ? GAIN_TEXT : LOSS_TEXT}`}
          >
            {formatAmount(ours)}
          </td>
          <td className="text-right tabular-nums">{formatAmount(theirs)}</td>
        </tr>
      ))}
    </tbody>
  </table>
)

type SideStatusProps = {
  title: string
  hull: number
  maxHull: number
  cannons: number
  sailors: number
  rigging: number
}

const SideStatus = ({ title, hull, maxHull, cannons, sailors, rigging }: SideStatusProps) => (
  <div className="flex flex-col gap-1">
    <p className="font-serif font-semibold text-stone-900">{title}</p>
    <span className="h-2 overflow-hidden rounded-full bg-stone-300/70">
      <span
        className="block h-full rounded-full bg-[#7a4a22] transition-[width] duration-300"
        style={{ width: `${Math.round((hull / maxHull) * 100)}%` }}
      />
    </span>
    <p className="flex flex-wrap gap-x-2 text-xs text-stone-600 tabular-nums">
      <span className="whitespace-nowrap">Корпус {formatAmount(hull)}</span>
      <span className="whitespace-nowrap">Вітрила {Math.round(rigging * 100)}%</span>
      <span className="whitespace-nowrap">Гармат {cannons}</span>
      <span className="whitespace-nowrap">Команда {sailors}</span>
    </p>
  </div>
)

/** Small ink marks for the orders. */
const OrderIcon = ({ order, light }: { order: Order; light: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
    <g
      fill="none"
      stroke={light ? '#f3e3b0' : '#2f1e0f'}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ORDER_ICONS[order]}
    </g>
  </svg>
)

const ORDER_ICONS = {
  round: <circle cx="12" cy="12" r="5" fill="#2f1e0f" />,
  chain: (
    <>
      <circle cx="6" cy="12" r="3" fill="#2f1e0f" />
      <circle cx="18" cy="12" r="3" fill="#2f1e0f" />
      <path d="M9 12 q 3 -3 6 0" />
    </>
  ),
  grape: (
    <g fill="#2f1e0f" stroke="none">
      <circle cx="8" cy="8" r="2" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="11" cy="13" r="2" />
      <circle cx="17" cy="14" r="2" />
      <circle cx="7" cy="16" r="2" />
      <circle cx="13" cy="19" r="2" />
    </g>
  ),
  close: <path d="M3 12 H 10 M7 9 L10 12 L7 15 M21 12 H 14 M17 9 L14 12 L17 15" />,
  open: <path d="M10 12 H 3 M6 9 L3 12 L6 15 M14 12 H 21 M18 9 L21 12 L18 15" />,
  board: (
    <>
      <path d="M5 19 L17 7 M15 5 L19 9" />
      <path d="M19 19 L7 7 M9 5 L5 9" />
    </>
  ),
  flee: (
    <>
      <path d="M4 16 Q12 4 20 12" />
      <path d="M17 9 L20 12 L16 13" />
      <path d="M3 20 q3 -2 6 0 t6 0 t6 0" stroke="#3f5a66" />
    </>
  ),
  repair: (
    <>
      <path d="M14 4 l6 6 l-3 3 l-6 -6 Z" fill="#2f1e0f" />
      <path d="M12 9 L4 17 l3 3 l8 -8" />
    </>
  ),
} as const satisfies Record<Order, ReactNode>
