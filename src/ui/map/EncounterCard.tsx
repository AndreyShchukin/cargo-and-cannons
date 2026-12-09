import { useEffect, useState, type ReactNode } from 'react'
import { SHIP_ARMS } from '../../data/battle.ts'
import { NPCS, type NpcKind } from '../../data/fleet.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import {
  fleeChance,
  kindOf,
  tribute,
  TACTICS,
  type Battle,
  type Encounter,
  type RoundReport,
  type Tactic,
} from '../../engine/battle.ts'
import { WANTED_DAYS } from '../../data/battle.ts'
import { GOODS } from '../../data/goods.ts'
import type { GameState } from '../../state/game.ts'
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
  round: (tactic: Tactic) => void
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
    cannons: battle ? battle.enemy.cannons : SHIP_ARMS[foe].cannons,
  }
}

type ChallengeProps = { game: GameState; encounter: Encounter; actions: PirateActions }

const Challenge = ({ game, encounter, actions }: ChallengeProps) => {
  const spec = NPCS[encounter.foe]
  const isNavy = spec.kind === 'navy'
  const chance = fleeChance(encounter.foe, game.shipSpeed, game.crew)
  const due = tribute(game.player)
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
      <BattleScene ours={ourShip(game)} theirs={theirShip(undefined, encounter.foe)} />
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

const TACTIC_NAME = {
  volley: 'Залп',
  boarding: 'Абордаж',
  manoeuvre: 'Маневр',
} as const satisfies Record<Tactic, string>

const TACTIC_HINT = {
  volley: 'б’є корпус; сильний проти маневру, слабкий проти абордажу',
  boarding:
    'вирішує команда; сильний проти залпу, від нього ухиляються маневром; абордаж на абордаж — рукопашна',
  manoeuvre: 'ухиляється від абордажу; наступний залп сильніший',
} as const satisfies Record<Tactic, string>

const Fight = ({ game, battle, fledFailed, isOurAttack, isPlaying, actions }: FightProps) => {
  const spec = NPCS[battle.foe]
  const words = FOE_WORDS[spec.kind]
  const last = battle.log[battle.log.length - 1]
  return (
    <>
      <header className="flex items-baseline justify-between gap-2">
        <h2 id="encounter-title" className="text-xl font-bold text-stone-900">
          Бій: {spec.name}
        </h2>
        <span className="shrink-0 font-sans text-sm whitespace-nowrap text-stone-600 tabular-nums">
          Раунд {battle.round + 1} з {battle.maxRounds}
        </span>
      </header>
      <BattleScene
        key={battle.log.length}
        ours={ourShip(game)}
        theirs={theirShip(battle, battle.foe)}
        round={last}
      />
      <div className="grid grid-cols-2 gap-3 font-sans text-sm">
        <SideStatus
          title={`«${game.captain.shipName}»`}
          hull={game.ship.hull}
          maxHull={SHIP_TYPES[game.ship.type].hull}
          cannons={game.ship.cannons}
          sailors={game.crew.sailors}
          aimed={battle.aimed}
        />
        <SideStatus
          title={words.they}
          hull={battle.enemy.hull}
          maxHull={SHIP_TYPES[spec.type].hull}
          cannons={battle.enemy.cannons}
          sailors={battle.enemy.sailors}
          aimed={battle.enemy.aimed}
        />
      </div>
      <p className="min-h-10 rounded border border-amber-900/20 bg-[#fbf5e4]/70 px-3 py-2 font-sans text-sm text-stone-700">
        {last
          ? isPlaying
            ? describeTactics(last, words)
            : describeRound(last, words)
          : fledFailed
            ? `Втекти не вдалося: ${words.they.toLowerCase()} вже поруч.`
            : isOurAttack
              ? `Ти наздогнав їх. ${words.they} готуються до бою. Обери тактику.`
              : `${words.they} йдуть на зближення. Обери тактику.`}
      </p>
      <div className="grid grid-cols-3 gap-2 font-sans">
        {TACTICS.map((tactic) => (
          <button
            key={tactic}
            type="button"
            onClick={() => actions.round(tactic)}
            disabled={isPlaying}
            title={TACTIC_HINT[tactic]}
            className={`${INK_BUTTON} flex flex-col items-center gap-1 py-2!`}
          >
            <TacticIcon tactic={tactic} />
            <span className="font-semibold">{TACTIC_NAME[tactic]}</span>
          </button>
        ))}
      </div>
      <details className="font-sans text-xs text-stone-500">
        <summary className="cursor-pointer text-stone-600">Як діють тактики</summary>
        <ul className="mt-1 flex flex-col gap-0.5">
          {TACTICS.map((tactic) => (
            <li key={tactic}>
              <span className="font-semibold text-stone-600">{TACTIC_NAME[tactic]}</span>{' '}
              {TACTIC_HINT[tactic]}
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}

/** Who did what, told while the round still plays out. */
const describeTactics = (report: RoundReport, words: FoeWords): string =>
  `Ти: ${TACTIC_NAME[report.ours].toLowerCase()}. ${words.they}: ${TACTIC_NAME[report.theirs].toLowerCase()}.`

const describeRound = (report: RoundReport, words: FoeWords): string => {
  const they = words.they
  const parts = [describeTactics(report, words)]
  if (report.hullDealt > 0) parts.push(`Твій залп: −${report.hullDealt} корпусу ${words.to}.`)
  if (report.hullTaken > 0) parts.push(`Їхній залп: −${report.hullTaken} твоєму корпусу.`)
  if (report.boarding?.melee)
    parts.push(
      report.boarding.by === 'us'
        ? 'Обидві команди кинулися на абордаж, і в рукопашній перемогли твої!'
        : `Обидві команди кинулися на абордаж, і в рукопашній ${they.toLowerCase()} взяли гору.`,
    )
  else if (report.boarding?.by === 'us')
    parts.push(report.boarding.carried ? 'Абордаж вдався!' : 'Абордаж відбили.')
  else if (report.boarding?.by === 'them')
    parts.push(
      report.boarding.carried ? `${they} взяли тебе на абордаж.` : `Абордаж ${words.of} відбито.`,
    )
  if (report.ours === 'boarding' && !report.boarding)
    parts.push(`${they} вивернулися від абордажу.`)
  if (report.theirs === 'boarding' && !report.boarding)
    parts.push('Ти вивернувся від їхнього абордажу.')
  if (report.lost > 0 || report.killed > 0)
    parts.push(`Втрати: твої ${report.lost}, ${words.of} ${report.killed}.`)
  return parts.join(' ')
}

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
  aimed: boolean
}

const SideStatus = ({ title, hull, maxHull, cannons, sailors, aimed }: SideStatusProps) => (
  <div className="flex flex-col gap-1">
    <p className="font-serif font-semibold text-stone-900">
      {title}
      {aimed && <span className="ml-1 text-xs font-normal text-stone-500 italic">приціл</span>}
    </p>
    <span className="h-2 overflow-hidden rounded-full bg-stone-300/70">
      <span
        className="block h-full rounded-full bg-[#7a4a22] transition-[width] duration-300"
        style={{ width: `${Math.round((hull / maxHull) * 100)}%` }}
      />
    </span>
    <p className="text-xs text-stone-600 tabular-nums">
      Корпус {formatAmount(hull)} · Гармат {cannons} · Команда {sailors}
    </p>
  </div>
)

/** Small ink marks for the three tactics. */
const TacticIcon = ({ tactic }: { tactic: Tactic }) => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
    <g fill="none" stroke="#2f1e0f" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {TACTIC_ICONS[tactic]}
    </g>
  </svg>
)

const TACTIC_ICONS = {
  volley: (
    <>
      <path d="M3 15 L13 11 L14 14 L4 18 Z" fill="#4a3019" />
      <circle cx="18" cy="9" r="2.2" fill="#2f1e0f" />
      <path d="M15 5 l1 2 M20 4 l-1 2 M22 9 h-2" />
    </>
  ),
  boarding: (
    <>
      <path d="M5 19 L17 7 M15 5 L19 9" />
      <path d="M19 19 L7 7 M9 5 L5 9" />
    </>
  ),
  manoeuvre: (
    <>
      <path d="M4 16 Q12 4 20 12" />
      <path d="M17 9 L20 12 L16 13" />
      <path d="M3 20 q3 -2 6 0 t6 0 t6 0" stroke="#3f5a66" />
    </>
  ),
} as const satisfies Record<Tactic, ReactNode>
