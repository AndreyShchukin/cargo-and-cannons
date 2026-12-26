import { ARREST_FINE_DAYS, SHIP_ARMS, WANTED_DAYS } from '../../data/battle.ts'
import { ARREST_GOLD_SHARE, PRISON_DAYS } from '../../data/prison.ts'
import { isSquadronShip, NPCS, navyStateOf, type NpcKind } from '../../data/fleet.ts'
import { STATES } from '../../data/states.ts'
import { standingWith } from '../../engine/reputation.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import {
  kindOf,
  type Battle,
  type Encounter,
  type EscortFate,
} from '../../engine/battle.ts'
import { npcProwess } from '../../engine/npcCaptains.ts'
import { CaptainNote } from './CaptainNote.tsx'
import { chargesOf } from '../../engine/supplies.ts'
import { GOODS } from '../../data/goods.ts'
import { RATIONS_PER_BARREL } from '../../data/supplies.ts'
import { useState } from 'react'
import { TOW_LIMIT } from '../../data/prizes.ts'
import { mastFactor } from '../../engine/krakenMeeting.ts'
import { prizeValue, towFactor } from '../../engine/prizes.ts'
import {
  contrabandAboard,
  fleeOddsHere,
  foeOf,
  prowessHere,
  sailingSpeed,
  trophyRepair,
  tributeFor,
  type GameState,
  type LiveOutcome,
} from '../../state/game.ts'
import { FORT_GUNS } from '../../data/liveBattle.ts'
import { RAID_WARNING_DAYS } from '../../data/raiders.ts'
import { raidWarningOf } from '../../engine/village.ts'
import { raidersNow } from '../../state/raiders.ts'
import { hasBuilding } from '../../state/village.ts'
import { formatAmount, formatDays, formatDucats } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { NPC_LOOKS, PLAYER_LOOK } from '../ships/shipLooks.ts'
import { BattleScene, type SceneShip } from './BattleScene.tsx'
import { LiveBattleScene } from '../battle/LiveBattleScene.tsx'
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
  /** Strike the colours to a squadron come to arrest her. */
  surrender: () => void
  fight: () => void
  /** The battle at the helm is over: settle what it came to. */
  finish: (outcome: LiveOutcome) => void
  /** Sail on, with these trophies (by their place on the card) in tow. */
  close: (towed?: readonly number[]) => void
  /** Leave Kruk's ships be and go back to the island's quay. */
  standDown: () => void
  /** Patch our hull with timber stripped from the trophies. */
  repair: () => void
}

type EncounterCardProps = { game: GameState; encounter: Encounter; actions: PirateActions }

/** Pirates alongside: the choice, then the battle at the helm, then what came of it. */
export const EncounterCard = ({ game, encounter, actions }: EncounterCardProps) => {
  const { battle } = encounter
  if (battle && !battle.end)
    return (
      <LiveBattleScene
        setup={{
          foe: battle.foe,
          ourAttack: encounter.ourAttack === true,
          ...(encounter.harbour && {
            isHarbour: true as const,
            hasFort: hasBuilding(game, 'fort'),
          }),
          ship: game.ship,
          sailors: game.crew.sailors,
          speed: game.shipSpeed * mastFactor(game.ship),
          charges: chargesOf(game.stores, game.ship.cannons),
          prowess: prowessHere(game),
          theirProwess: npcProwess(foeOf(game, battle.foe)),
          ...(encounter.escorts && { escorts: encounter.escorts }),
          ...(encounter.allies && { allies: encounter.allies }),
          ...(game.crew.drill && { drill: game.crew.drill }),
          seed: game.rngState,
        }}
        opening={openingOf(encounter)}
        onFinish={actions.finish}
      />
    )
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-stone-900/40 safe-p-3">
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="encounter-title"
        className={`${PARCHMENT_CARD} sea-event-in flex max-h-full w-full max-w-lg flex-col gap-3 overflow-y-auto px-4 py-4 font-serif`}
      >
        {!battle &&
          (isSquadronShip(encounter.foe) ? (
            <SquadronChallenge game={game} encounter={encounter} actions={actions} />
          ) : encounter.harbour ? (
            <HarbourChallenge game={game} encounter={encounter} actions={actions} />
          ) : (
            <Challenge game={game} encounter={encounter} actions={actions} />
          ))}
        {battle && (
          <Aftermath
            game={game}
            battle={battle}
            encounter={encounter}
            onClose={actions.close}
            onRepair={actions.repair}
          />
        )}
      </article>
    </div>
  )
}

/** Why it came to blows, said as the battle opens. */
const openingOf = (encounter: Encounter): string => {
  const spec = NPCS[encounter.foe]
  if (isSquadronShip(encounter.foe))
    return `${capitalized(spec.name)} веде ескадру в гавань. Вона відступить, коли він втратить чверть корпусу або команди.`
  if (encounter.harbour)
    return `${capitalized(spec.name)} входить у гавань. Він відступить, лише коли втратить чверть корпусу або команди.`
  if (encounter.ourAttack) return `Ти наздогнав ${spec.name}. Тепер усе вирішать кермо і гармати.`
  if (encounter.fledFailed)
    return `Відірватися не вдалося: ${spec.name} уже поруч. Доведеться битися.`
  return `${capitalized(spec.name)} йде на тебе. Викочуй гармати!`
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
  const chance = fleeOddsHere(game, encounter.foe)
  const due = tributeFor(game)
  const crew = 'crew' in spec ? spec.crew : FOE_WORDS[spec.kind].they.toLowerCase()
  const inspection = encounter.inspection === true
  const escorts = encounter.escorts ?? []
  const squadron = escorts.length > 0
  const arrest = encounter.arrest === true
  const crown = navyStateOf(encounter.foe)
  const crownName = crown ? STATES[crown].name : ''
  const standing = crown ? standingWith(game.reputation, crown) : 0
  const company = squadron ? `, з ним ${escorts.map(({ name }) => name).join(' і ')}` : ''
  const theirGuns = SHIP_ARMS[encounter.foe].cannons + escorts.reduce((sum, { cannons }) => sum + cannons, 0)
  const theirCrew = SHIP_ARMS[encounter.foe].crew + escorts.reduce((sum, { crew }) => sum + crew, 0)
  const smuggledNames = contrabandAboard(game)
    .map((goodId) => GOODS[goodId].name.toLowerCase())
    .join(', ')
  return (
    <>
      <header className="text-center">
        <h2 id="encounter-title" className="text-2xl font-bold text-stone-900">
          {inspection
            ? 'Огляд вантажу!'
            : arrest
              ? 'Тебе прийшли заарештувати!'
              : squadron
              ? 'Військова ескадра!'
              : isNavy
                ? 'Військовий корабель!'
                : 'Пірати!'}
        </h2>
        <p className="text-stone-700 italic">
          {inspection
            ? `${capitalized(spec.name)} (${crew}) наказує спустити вітрила: у твоєму трюмі контрабанда (${smuggledNames}).`
            : arrest
              ? `Твоя репутація в країні ${crownName}: ${String(standing).replace('-', '−')}. Ескадра має наказ затримати тебе: ${spec.name}${company}.`
              : isNavy
              ? `Тебе розшукують за напад на мирні кораблі: ${crew} наказують спустити вітрила. Це ${spec.name}${company}.`
              : `Чорний прапор на обрії: ${crew} наздоганяють тебе. Це ${spec.name}.`}
        </p>
      </header>
      <BattleScene ours={ourShip(game)} theirs={theirShip(undefined, encounter.foe)} range="near" />
      {!inspection && <CaptainNote game={game} ship={foeOf(game, encounter.foe)} />}
      <Compare
        foe={FOE_WORDS[spec.kind].they}
        rows={[
          ...(squadron ? [['Кораблі', 1, 1 + escorts.length] as [string, number, number]] : []),
          ['Гармати', game.ship.cannons, theirGuns],
          ['Команда', game.crew.sailors, theirCrew],
          ['Корпус', game.ship.hull, SHIP_TYPES[spec.type].hull],
          ['Швидкість', sailingSpeed(game), spec.speed],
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
            {inspection ? (
              'Віддати товар'
            ) : (
              <>
                {isNavy ? 'Штраф' : 'Відкупитися'} <Coin className="h-4 w-4" />
                {formatAmount(due)}
              </>
            )}
          </button>
        </div>
        {arrest && (
          <button type="button" onClick={actions.surrender} className={`${INK_BUTTON} w-full py-2!`}>
            Здатися
          </button>
        )}
        <p className="text-center text-xs text-stone-500">
          {inspection
            ? 'Варта забере весь куплений у контрабандистів товар. Якщо відкриєш вогонь, тебе оголосять у розшук.'
            : arrest
            ? `Штраф дасть спокій на ${ARREST_FINE_DAYS} днів, але репутації не виправить. Здашся або програєш бій: корабель і ${Math.round(ARREST_GOLD_SHARE * 100)}% золота конфіскують, ${PRISON_DAYS} днів тюрми.`
            : isNavy
            ? 'Сплатиш штраф, і військові перестануть на тебе полювати.'
            : due > game.player.gold
              ? 'Золота не вистачить: решту пірати візьмуть товаром.'
              : 'Пірати хочуть чверть твого золота й вантажу, але не більше тисячі.'}
        </p>
      </div>
    </>
  )
}

/** Before the battle in the island's harbour: who comes, and a last chance to think again. */
const HarbourChallenge = ({ game, encounter, actions }: ChallengeProps) => {
  const spec = NPCS[encounter.foe]
  const escorts = encounter.escorts ?? []
  const guns = SHIP_ARMS[encounter.foe].cannons + escorts.reduce((sum, { cannons }) => sum + cannons, 0)
  const men = SHIP_ARMS[encounter.foe].crew + escorts.reduce((sum, { crew }) => sum + crew, 0)
  return (
    <>
      <header className="text-center">
        <h2 id="encounter-title" className="text-2xl font-bold text-stone-900">
          Бій у гавані
        </h2>
        <p className="text-stone-700 italic">
          {`Мартен Крук веде ${spec.name}`}
          {escorts.length > 0
            ? `, а за ним ${escorts.map(({ name }) => name).join(' і ')}.`
            : '. Шебеки з ним немає.'}
        </p>
      </header>
      <BattleScene ours={ourShip(game)} theirs={theirShip(undefined, encounter.foe)} range="near" />
      <CaptainNote game={game} ship={foeOf(game, encounter.foe)} />
      <Compare
        foe="Крук"
        rows={[
          ['Кораблі', 1, 1 + escorts.length],
          ['Гармати', game.ship.cannons, guns],
          ['Команда', game.crew.sailors, men],
          ['Корпус', game.ship.hull, SHIP_TYPES[spec.type].hull],
          ['Швидкість', sailingSpeed(game), spec.speed],
        ]}
      />
      {hasBuilding(game, 'fort') && (
        <p className="text-center font-sans text-sm text-stone-700">
          Форт прикриває гавань: {FORT_GUNS} гармат. Замани фрегат у золоте коло, і вони стрілятимуть.
        </p>
      )}
      <div className="flex flex-col gap-2 bg-[#f4e9cc] font-sans short:sticky short:bottom-0 short:-mx-4 short:-mb-4 short:grid short:grid-cols-2 short:px-4 short:py-2">
        <button type="button" onClick={actions.fight} className={`${SEAL_BUTTON} min-h-11 w-full`}>
          Битися
        </button>
        <button type="button" onClick={actions.standDown} className={`${INK_BUTTON} min-h-11 w-full`}>
          Повернутися на берег
        </button>
        <p className="text-center text-xs text-stone-600 short:col-span-2">
          {harbourStake(game)}
        </p>
      </div>
    </>
  )
}

/** Before the battle on the night of the bell: who comes, who stands beside the captain, and what is at stake. */
const SquadronChallenge = ({ game, encounter, actions }: ChallengeProps) => {
  const { escorts = [], allies = [], foe } = encounter
  const spec = NPCS[foe]
  const { cannons, crew } = SHIP_ARMS[foe]
  const sumOf = (ships: readonly { cannons: number; crew: number }[], what: 'cannons' | 'crew') =>
    ships.reduce((sum, ship) => sum + ship[what], 0)
  return (
    <>
      <header className="text-center">
        <h2 id="encounter-title" className="text-2xl font-bold text-stone-900">
          Бій у гавані
        </h2>
        <p className="text-stone-700 italic">
          {`${capitalized(spec.name)}${escorts.length > 0 ? `, за ним ${escorts.map(({ name }) => name).join(' і ')}` : ' іде сам'}.`}
        </p>
      </header>
      <BattleScene ours={ourShip(game)} theirs={theirShip(undefined, foe)} range="near" />
      <Compare
        foe="Ескадра"
        us="Місто"
        rows={[
          ['Кораблі', 1 + allies.length, 1 + escorts.length],
          [
            'Гармати',
            game.ship.cannons + sumOf(allies, 'cannons'),
            cannons + sumOf(escorts, 'cannons'),
          ],
          ['Команда', game.crew.sailors + sumOf(allies, 'crew'), crew + sumOf(escorts, 'crew')],
        ]}
      />
      <p className="text-center font-sans text-sm text-stone-700">
        Поруч із тобою {allies.map(({ name }) => name).join(', ')}.
        {hasBuilding(game, 'fort') && ` Форт додає ${FORT_GUNS} гармат.`}
      </p>
      <p className="text-center font-sans text-xs text-stone-600">
        Програєш, і згорять ратуша та монетний двір, а половина хліба пропаде. Ніхто не загине, і в
        дзвін можна буде вдарити знову.
      </p>
      <div className="flex flex-col gap-2 bg-[#f4e9cc] font-sans short:sticky short:bottom-0 short:-mx-4 short:-mb-4 short:grid short:grid-cols-2 short:px-4 short:py-2">
        <button type="button" onClick={actions.fight} className={`${SEAL_BUTTON} min-h-11 w-full`}>
          Битися
        </button>
        <button type="button" onClick={actions.standDown} className={`${INK_BUTTON} min-h-11 w-full`}>
          Повернутися на берег
        </button>
      </div>
    </>
  )
}

/** On the night of the bell the city itself is won or lost. */
const nightEnding = (end: Battle['end'], ending: Ending): Ending => {
  if (end === 'escaped' || end === 'beaten')
    return {
      title: 'Ніч програно',
      story: 'Ескадра зайшла в гавань. Люди перечекали в горах, а ратуша й монетний двір горять.',
      won: false,
    }
  if (end === 'withdrew')
    return {
      title: 'Місто встояло',
      story: 'Флагман розвернувся в туман, за ним решта. На вежі дзвонять, і цього разу від радості.',
      won: true,
    }
  return { ...ending, title: 'Місто встояло' }
}

/** Keeping out of the way is not enough. */
const HARBOUR_AIM = 'Щоб Крук відступив, фрегат має втратити чверть корпусу або команди.'

/** How soon Kruk comes after a lost battle; the first town's bell gives more time. */
const raidWarning = (game: GameState): number =>
  game.island?.village ? raidWarningOf(game.island.village) : RAID_WARNING_DAYS

/** What hangs on the battle. */
const harbourStake = (game: GameState): string =>
  raidersNow(game)?.raidOn === undefined
    ? `${HARBOUR_AIM} Інакше через ${formatDays(raidWarning(game))} буде набіг.`
    : `${HARBOUR_AIM} Інакше Крук пограбує склади одразу.`

/** In the harbour running away is losing it, and driving the pirates off is winning. */
const harbourEnding = (end: Battle['end'], ending: Ending): Ending => {
  if (end === 'escaped')
    return {
      title: 'Гавань лишилася без захисту',
      story: 'Фрегат майже цілий, і Крук лишився біля причалу.',
      won: false,
    }
  if (end === 'withdrew')
    return {
      title: 'Гавань вистояла',
      story: 'Крук розвернув фрегат і зник у тумані. На березі дзвонять.',
      won: true,
    }
  if (end === 'beaten')
    return { ...ending, story: 'Пірати забрали з борту, що хотіли. Гавань лишилася без захисту.' }
  return ending
}

type AftermathProps = {
  game: GameState
  battle: Battle
  encounter: Encounter
  onClose: (towed?: readonly number[]) => void
  onRepair: () => void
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
            ? 'Купці спустили прапор. Їхні гроші й вантаж тепер твої.'
            : `${they} здалися. Їхня скарбниця й комора тепер твої.`,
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
  pirate: 'Пірати перебралися на борт і забрали, що хотіли. Життя лишили.',
  trader:
    'Купці відбили напад і самі кинулися на твій борт. Забрали своє за зухвалість і відпустили.',
  navy: 'Військові взяли тебе на абордаж і конфіскували частину вантажу й скарбниці. Добре, що не повісили.',
} as const satisfies Record<NpcKind, string>

const ESCORT_FATES = {
  sunk: 'потоплено',
  captured: 'захоплено',
  fled: 'втеча',
  afloat: 'на плаву',
} as const satisfies Record<EscortFate, string>

const ARRESTED_ENDING: Ending = {
  title: 'Тебе заарештовано',
  story: 'Солдати ескадри перебралися на борт, і команда склала зброю. Тебе ведуть у кайданах.',
  won: false,
}

const DEFEAT_LOSS = {
  pirate: 'Пірати забрали половину вантажу і третину золота',
  trader: 'Купці забрали половину вантажу і третину золота як плату за напад',
  navy: 'Конфісковано половину вантажу і третину золота',
} as const satisfies Record<NpcKind, string>

const Aftermath = ({ game, battle, encounter, onClose, onRepair }: AftermathProps) => {
  const trophies = encounter.trophies ?? []
  const room = Math.max(0, TOW_LIMIT - (game.prizes?.length ?? 0))
  const [towed, setTowed] = useState<readonly number[]>(() =>
    trophies.map((_, i) => i).slice(0, room),
  )
  const spec = NPCS[battle.foe]
  const kind = kindOf(battle.foe)
  const plain = endingOf(battle.end, kind, capitalized(spec.name.split(' ')[0] ?? 'Корабель'))
  const ending = encounter.arrested
    ? ARRESTED_ENDING
    : isSquadronShip(battle.foe)
      ? nightEnding(battle.end, plain)
      : encounter.harbour
      ? harbourEnding(battle.end, plain)
      : plain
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
        {spoils?.escortGold ? (
          <li className="font-normal text-stone-700">
            з неї призові за ескорт: {formatDucats(spoils.escortGold)}
          </li>
        ) : null}
        {spoils?.chest ? (
          <li className={GAIN_TEXT}>{encounter.harbour && !isSquadronShip(battle.foe) ? 'Скарбниця Крука' : 'Скарбниця ескадри'}: {formatDucats(spoils.chest)}</li>
        ) : null}
        {spoils?.goods?.map(({ goodId, quantity }) => (
          <li key={goodId}>
            У трюм: {formatAmount(quantity)} од. «{GOODS[goodId].name}»
          </li>
        ))}
        {spoils?.leftBehind ? (
          <li className="font-normal text-stone-600">
            Не влізло в трюм: {formatAmount(spoils.leftBehind)} од.
          </li>
        ) : null}
        {spoils?.emptyHold && <li className="font-normal text-stone-600">Трюм у купця був порожній</li>}
        {spoils?.provisions ? (
          <li>Провізія: {formatAmount(Math.floor(spoils.provisions / RATIONS_PER_BARREL))} бочок</li>
        ) : null}
        {spoils?.medicine ? <li>Скрині ліків: {formatAmount(spoils.medicine)}</li> : null}
        {spoils?.charges ? <li>Заряди з їхнього погреба: {formatAmount(spoils.charges)}</li> : null}
        {spoils?.cargoTaken && <li>{DEFEAT_LOSS[kind]}</li>}
        {encounter.arrested && (
          <li className={LOSS_TEXT}>
            Корабель, вантаж і {Math.round(ARREST_GOLD_SHARE * 100)}% золота конфіскують. Попереду{' '}
            {PRISON_DAYS} днів у в’язниці.
          </li>
        )}
        {encounter.escorts?.map(({ name }, index) => (
          <li key={name} className="font-normal text-stone-700">
            {capitalized(name)}: {ESCORT_FATES[encounter.escortFates?.[index] ?? 'afloat']}
          </li>
        ))}
        {encounter.ourAttack && kind !== 'pirate' && (
          <li className={LOSS_TEXT}>Військові полюватимуть на тебе {WANTED_DAYS} днів</li>
        )}
        <li className="font-normal text-stone-600">
          {battle.live
            ? `Бій тривав ${durationOf(battle.live.seconds)}. Втрати команди: ${battle.live.lost}.`
            : `Раундів: ${battle.log.length}. Втрати команди: ${battle.log.reduce((sum, round) => sum + round.lost, 0)}.`}
        </li>
      </ul>
      {trophies.length > 0 && (
        <Trophies
          game={game}
          encounter={encounter}
          room={room}
          towed={towed}
          onToggle={(index) =>
            setTowed((now) =>
              now.includes(index)
                ? now.filter((each) => each !== index)
                : now.length < room
                  ? [...now, index]
                  : now,
            )
          }
          onRepair={onRepair}
        />
      )}
      <button
        type="button"
        onClick={() => onClose(towed)}
        autoFocus
        className={`${SEAL_BUTTON} min-h-11 w-40`}
      >
        Далі
      </button>
    </div>
  )
}

type TrophiesProps = {
  game: GameState
  encounter: Encounter
  /** How many more prizes she can take in tow. */
  room: number
  towed: readonly number[]
  onToggle: (index: number) => void
  onRepair: () => void
}

/** The ships taken: patch our hull with their timber, and choose which to tow to the prize court. */
const Trophies = ({ game, encounter, room, towed, onToggle, onRepair }: TrophiesProps) => {
  const trophies = encounter.trophies ?? []
  const repair = trophyRepair(game)
  const maxHull = SHIP_TYPES[game.ship.type].hull
  const inTow = [...(game.prizes ?? []), ...trophies.filter((_, i) => towed.includes(i))]
  const speedShare = Math.round(towFactor(inTow) * 100)
  return (
    <section className="flex w-full flex-col gap-2 rounded border border-amber-900/25 bg-amber-50/50 px-3 py-2 text-left font-sans text-sm">
      <h3 className="font-serif text-base font-bold text-stone-900">Трофеї</h3>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-stone-700">
          Корпус: {formatAmount(game.ship.hull)} / {formatAmount(maxHull)}
          {encounter.repaired && <span className={GAIN_TEXT}> · залатано</span>}
        </span>
        {!encounter.repaired && repair > 0 && (
          <button type="button" onClick={onRepair} className={INK_BUTTON}>
            Залатати з трофеїв +{formatAmount(repair)}
          </button>
        )}
      </div>
      <p className="text-stone-600">
        Взяти на буксир (до {TOW_LIMIT}) і продати в найближчому порту. Кого не візьмеш, підпалять.
      </p>
      <ul className="flex flex-col gap-1">
        {trophies.map((prize, index) => {
          const isTowed = towed.includes(index)
          const isFull = !isTowed && towed.length >= room
          return (
            <li key={`${prize.name}-${index}`}>
              <label
                className={`flex min-h-11 items-center gap-2 rounded px-1 ${isFull ? 'opacity-50' : 'cursor-pointer'}`}
              >
                <input
                  type="checkbox"
                  checked={isTowed}
                  disabled={isFull}
                  onChange={() => onToggle(index)}
                  className="size-5 accent-amber-800"
                />
                <span className="flex-1 text-stone-800">
                  {capitalized(prize.name)}, корпус{' '}
                  {Math.round((prize.hull / SHIP_TYPES[prize.type].hull) * 100)}%
                </span>
                <span className="font-semibold tabular-nums text-stone-900">
                  ~{formatDucats(prizeValue(prize))}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
      {towed.length > 0 && (
        <p className={LOSS_TEXT}>
          З буксиром хід {speedShare}% від звичайного.
        </p>
      )}
      {room === 0 && <p className="text-stone-600">Буксир уже повний.</p>}
    </section>
  )
}

/** «2 хв 15 с». */
const durationOf = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return minutes > 0 ? `${minutes} хв ${rest} с` : `${rest} с`
}

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

type CompareProps = { foe: string; us?: string; rows: [string, number, number][] }

export const Compare = ({ foe, us = 'Ти', rows }: CompareProps) => (
  <table className="w-full font-sans text-sm">
    <thead>
      <tr className="text-xs tracking-wide text-stone-500 uppercase">
        <th className="text-left font-normal" />
        <th className="text-right font-normal">{us}</th>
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
