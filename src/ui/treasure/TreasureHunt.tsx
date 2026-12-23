import { GOODS } from '../../data/goods.ts'
import { LAYERS, PARTIES, type PartyId } from '../../data/treasure.ts'
import {
  ambushChance,
  holdChance,
  isDigOver,
  isDugOut,
  partySize,
  type Dig,
} from '../../engine/treasure.ts'
import { prowessHere, type GameState } from '../../state/game.ts'
import { formatDucats, formatSailors } from '../format.ts'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { BeachScene } from './BeachScene.tsx'
import { CoastScrap } from './CoastScrap.tsx'
import { RelicNote } from './FindsDialog.tsx'
import { Overlay } from './Overlay.tsx'
import { RelicArt } from './RelicArt.tsx'

/** Palms grow no further from the equator than this. */
const PALM_LATITUDE = 36

const PARTY_NAMES: Record<PartyId, string> = { few: 'Кілька людей', many: 'Пів команди' }
const PARTY_NOTES: Record<PartyId, string> = {
  few: 'Їх важко помітити, але й відбитися важко.',
  many: 'Більше шуму, зате є кому тримати оборону.',
}

const chanceText = (chance: number): string => `${Math.round(chance * 100)}%`

/** Chance of an ambush on at least one of the days. */
const anyAmbush = (party: PartyId): number =>
  1 - LAYERS.reduce((quiet, _, day) => quiet * (1 - ambushChance(party, day)), 1)

type LandingCardProps = {
  game: GameState
  onLand: (party: PartyId) => void
  onClose: () => void
}

/** The lookout knows the coast on the map: whom to send ashore, or sail on. */
export const LandingCard = ({ game, onLand, onClose }: LandingCardProps) => {
  const map = game.wonders?.map
  if (!map) return null
  const { boarding } = prowessHere(game)
  return (
    <Overlay titleId="landing-title" onClose={onClose} className="max-w-lg gap-3 short:max-w-3xl">
      <div className="flex flex-col items-center gap-3 short:flex-row short:items-start short:gap-5">
        <CoastScrap map={map} className="w-44 shrink-0 rotate-2 sm:w-52" />
        <div className="flex w-full min-w-0 flex-col gap-3">
          <h2
            id="landing-title"
            className="text-center text-2xl font-bold text-stone-900 short:text-left"
          >
            Той самий берег!
          </h2>
          <p className="text-center text-stone-700 italic short:text-left">
            Марсовий тримає клапоть на витягнутій руці: мис, затока, усе збігається. Копати три дні,
            щодня глибше. Кого послати на берег?
          </p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(PARTIES) as PartyId[]).map((party) => (
              <li key={party}>
                <button
                  type="button"
                  onClick={() => onLand(party)}
                  className="flex h-full w-full flex-col gap-1 rounded border border-amber-900/50 bg-[#efe1bd] px-3 py-2 text-left shadow-sm hover:bg-[#f7ecd0]"
                >
                  <span className="font-semibold text-stone-900">
                    {PARTY_NAMES[party]}{' '}
                    <span className="font-sans text-sm font-normal text-stone-600">
                      {formatSailors(partySize(party, game.crew.sailors))}
                    </span>
                  </span>
                  <span className="font-sans text-xs text-stone-600">{PARTY_NOTES[party]}</span>
                  <span className="font-sans text-xs text-stone-800">
                    Ризик засідки за три дні: {chanceText(anyAmbush(party))}
                  </span>
                  <span className="font-sans text-xs text-stone-800">
                    Шанс відбитися: {chanceText(holdChance(party, boarding))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onClose}
            className={`${INK_BUTTON} min-h-11 self-center short:self-start`}
          >
            Не зараз
          </button>
        </div>
      </div>
    </Overlay>
  )
}

type DigCardProps = { game: GameState; onDig: () => void; onBoard: () => void }

/** The party at the pit: what has come up, the risk of another day, and the way back aboard. */
export const DigCard = ({ game, onDig, onBoard }: DigCardProps) => {
  const { map, dig } = game.wonders ?? {}
  if (!map || !dig) return null
  const isOver = isDigOver(dig)
  return (
    <Overlay titleId="dig-title" className="max-w-xl gap-3 short:max-w-4xl">
      <div className="flex flex-col gap-3 short:flex-row short:gap-4">
        <BeachScene
          dig={dig}
          isSouthern={Math.abs(map.cross.lat) < PALM_LATITUDE}
          className="w-full shrink-0 self-start rounded border border-amber-900/40 short:w-1/2"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="text-center short:text-left">
            <h2 id="dig-title" className="text-2xl font-bold text-stone-900">
              {titleOf(dig)}
            </h2>
            {/* With a relic to show, a phone held sideways has no room for the story. */}
            <p className={`text-balance text-stone-700 italic ${dig.relic ? 'short:hidden' : ''}`}>
              {storyOf(dig)}
            </p>
          </div>
          {dig.ambush && (
            <p
              className={`text-center font-sans text-sm font-semibold short:text-left ${LOSS_TEXT}`}
            >
              {dig.ambush.held
                ? 'Напали пірати, але наші відбилися.'
                : 'Пірати забрали половину здобичі.'}{' '}
              {dig.ambush.dead > 0 && `Загинуло: ${formatSailors(dig.ambush.dead)}.`}
            </p>
          )}
          <Haul dig={dig} />
          {dig.relic && (
            <div className="flex items-center gap-3 rounded border border-amber-900/40 bg-[#fbf5e4] p-3">
              <RelicArt id={dig.relic} className="h-20 w-20 shrink-0 short:h-14 short:w-14" />
              <div className="flex flex-col gap-1">
                <RelicNote id={dig.relic} isShort />
                {game.career.relics?.includes(dig.relic) && (
                  <p className="font-sans text-sm text-stone-700">
                    Така в тебе вже є. Цю купить антиквар у порту.
                  </p>
                )}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2 short:justify-start">
            {!isOver && (
              <button
                type="button"
                onClick={onDig}
                autoFocus
                className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
              >
                {dig.days === 0 ? 'Копати' : 'Копати далі'}: 1 день
              </button>
            )}
            <button
              type="button"
              onClick={onBoard}
              className={`${isOver ? SEAL_BUTTON : INK_BUTTON} min-h-11 whitespace-nowrap`}
            >
              {dig.days === 0 ? 'Облишити скарб' : 'Забрати все на корабель'}
            </button>
          </div>
          {!isOver && (
            <p className="text-center font-sans text-xs text-stone-600 short:text-left">
              Ризик засідки наступного дня: {chanceText(ambushChance(dig.party, dig.days))}.
              Повернешся на корабель, і решта лишиться в землі назавжди.
            </p>
          )}
        </div>
      </div>
    </Overlay>
  )
}

const titleOf = (dig: Dig): string =>
  dig.ambush?.held === false
    ? 'Засідка!'
    : isDugOut(dig)
      ? 'Скриня наша!'
      : dig.days === 0
        ? 'Висадка'
        : `День ${dig.days} з ${LAYERS.length}`

const storyOf = (dig: Dig): string => {
  if (dig.ambush?.held === false)
    return 'Хтось давно стежив за цим берегом. Команда відступила до шлюпок.'
  if (dig.days === 0)
    return 'Хрест припадає на місце між старими деревами. Пісок тут м’якший, ніж довкола.'
  if (dig.days === 1) return 'Лопата брязнула об глек із монетами. Але під ним земля теж копана.'
  if (dig.days === 2) return 'Ще один сховок, глибше. А знизу глухо відгукується дерево.'
  return 'На самому дні стояла скриня, а в ній поверх золота лежала загорнута в шовк річ.'
}

const Haul = ({ dig }: { dig: Dig }) =>
  dig.days === 0 ? null : (
    <p className="text-center font-sans text-sm text-stone-800 short:text-left">
      Викопано: <strong className="text-stone-900">{formatDucats(dig.gold)}</strong>
      {dig.goods.map(({ goodId, quantity }) => (
        <span key={goodId}>
          {' '}
          і{' '}
          <strong className="text-stone-900">
            {GOODS[goodId].name.toLowerCase()}, {quantity} од.
          </strong>
        </span>
      ))}
    </p>
  )
