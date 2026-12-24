import { useEffect, type ReactNode } from 'react'
import {
  BELL_AIR,
  DIVES,
  GUNS_A_LIFT,
  LIFT_IDS,
  LIFTS,
  WRECK_SITES,
  type LiftId,
} from '../../data/galleon.ts'
import { levelOf } from '../../engine/career.ts'
import {
  isDivingOver,
  leftInWreck,
  liftedGold,
  liftRisk,
  NOTHING_LIFTED,
  type Galleon,
  type Lifted,
} from '../../engine/galleon.ts'
import type { GameState } from '../../state/game.ts'
import { formatDucats } from '../format.ts'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { Overlay } from '../treasure/Overlay.tsx'
import { DiveScene } from './DiveScene.tsx'

export type GalleonActions = {
  dive: () => void
  lift: (lift: LiftId) => void
  raise: () => void
  leave: () => void
}

const LIFT_NAMES: Record<LiftId, string> = {
  chests: 'Скриня срібла',
  guns: `Бронзові гармати, ${GUNS_A_LIFT}`,
  cabin: 'Каюта капітана',
}

/** «скринь срібла 3, гармат 2, скарбничка з каюти» */
const listLifted = (lifted: Lifted): string =>
  [
    lifted.chests > 0 && `скринь срібла ${lifted.chests}`,
    lifted.guns > 0 && `гармат ${lifted.guns * GUNS_A_LIFT}`,
    lifted.cabin > 0 && 'скарбничка з каюти',
  ]
    .filter(Boolean)
    .join(', ')

type SceneCardProps = {
  titleId: string
  galleon: Galleon
  title: string
  story: string
  onClose?: () => void
  children: ReactNode
}

const SceneCard = ({ titleId, galleon, title, story, onClose, children }: SceneCardProps) => (
  <Overlay
    titleId={titleId}
    {...(onClose && { onClose })}
    className="max-w-xl gap-3 short:max-w-4xl"
  >
    <div className="flex flex-col gap-3 short:flex-row short:gap-4">
      <DiveScene
        galleon={galleon}
        className="w-full shrink-0 self-start rounded border border-amber-900/40 short:w-1/2"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3 short:gap-2">
        <div className="text-center short:text-left">
          <h2 id={titleId} className="text-2xl font-bold text-stone-900">
            {title}
          </h2>
          <p className={`text-balance text-stone-700 italic ${galleon.dive ? 'short:hidden' : ''}`}>
            {story}
          </p>
        </div>
        {children}
      </div>
    </div>
  </Overlay>
)

type WreckFoundCardProps = { galleon: Galleon; onMoor: () => void; onClose: () => void }

/** The ship is over the wreck: get the bell ready, or sail on for now. */
export const WreckFoundCard = ({ galleon, onMoor, onClose }: WreckFoundCardProps) => (
  <SceneCard
    titleId="wreck-found-title"
    galleon={galleon}
    title="Галеон під нами!"
    story="Вода тут прозора, і лежить він неглибоко. Крізь хвилі видно щоглу й різьблену корму."
    onClose={onClose}
  >
    <p className="text-center font-sans text-sm text-stone-800 short:text-left">
      Дзвін можна спускати {DIVES} рази, раз на день. Повітря в ньому на {BELL_AIR} подихів.
    </p>
    <div className="flex flex-wrap items-center justify-center gap-2 short:justify-start">
      <button
        type="button"
        onClick={onMoor}
        autoFocus
        className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
      >
        Готувати дзвін
      </button>
      <button
        type="button"
        onClick={onClose}
        className={`${INK_BUTTON} min-h-11 whitespace-nowrap`}
      >
        Не зараз
      </button>
    </div>
  </SceneCard>
)

type DivingCardProps = { game: GameState; actions: GalleonActions }

/** Work over the wreck: on deck between dives, and down in the bell. */
export const DivingCard = ({ game, actions }: DivingCardProps) => {
  const galleon = game.wonders?.galleon
  // The buttons change with every dive, so the keyboard is taken to the new ones.
  const isDown = galleon?.dive !== undefined
  useEffect(() => {
    document.getElementById(isDown ? 'lifts' : 'bell-button')?.focus()
  }, [isDown])
  if (!galleon) return null
  return galleon.dive ? (
    <Below game={game} galleon={galleon} actions={actions} />
  ) : (
    <OnDeck game={game} galleon={galleon} actions={actions} />
  )
}

type WorkProps = DivingCardProps & { galleon: Galleon }

const OnDeck = ({ game, galleon, actions }: WorkProps) => {
  const isOver = isDivingOver(galleon)
  const { parted } = galleon
  const level = levelOf(game.career)
  const raised = listLifted(galleon.raised)
  return (
    <SceneCard
      titleId="deck-title"
      galleon={galleon}
      title={deckTitle(galleon)}
      story={deckStory(galleon)}
    >
      {parted && (
        <p className={`text-center font-sans text-sm font-semibold short:text-left ${LOSS_TEXT}`}>
          {listLifted(parted.lost)
            ? `З дзвоном пропало: ${listLifted(parted.lost)}.`
            : 'Дзвін пропав порожнім.'}{' '}
          {parted.drowned > 0 ? 'Один нирець не виринув.' : 'Нирці виринули живі.'}
        </p>
      )}
      <p className="text-center font-sans text-sm text-stone-800 short:text-left">
        {raised ? (
          <>
            На палубі: {raised}. Разом{' '}
            <strong className="text-stone-900">
              {formatDucats(liftedGold(galleon, galleon.raised, level))}
            </strong>
            .
          </>
        ) : (
          'На палубі ще нічого немає.'
        )}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 short:justify-start">
        {!isOver && (
          <button
            id="bell-button"
            type="button"
            onClick={actions.dive}
            className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
          >
            Спустити дзвін: 1 день
          </button>
        )}
        <button
          type="button"
          onClick={actions.leave}
          className={`${isOver ? SEAL_BUTTON : INK_BUTTON} min-h-11 whitespace-nowrap`}
        >
          {galleon.dives === 0 ? 'Повернутись пізніше' : 'Плисти далі'}
        </button>
      </div>
      {!isOver && galleon.dives > 0 && (
        <p className="text-center font-sans text-xs text-stone-600 short:text-left">
          Попливеш, і решта лишиться морю: наступний шторм занесе галеон піском.
        </p>
      )}
    </SceneCard>
  )
}

const deckTitle = (galleon: Galleon): string => {
  if (galleon.parted) return 'Ланцюг обірвався!'
  if (isDivingOver(galleon)) return 'Дзвін на палубі'
  return `Занурення ${galleon.dives + 1} з ${DIVES}`
}

const deckStory = (galleon: Galleon): string => {
  if (galleon.parted) return 'Кабестан крутнувся порожнем. Дзвін ліг на дно поруч із галеоном.'
  if (isDivingOver(galleon))
    return leftInWreck(galleon).chests + leftInWreck(galleon).guns + leftInWreck(galleon).cabin > 0
      ? 'Ланцюг протерся, спускати дзвін удруге ніхто не візьметься.'
      : 'У галеоні лишилися самі краби. Чистіше вже не прибереш.'
  if (galleon.dives === 0)
    return `Галеон лежить ${WRECK_SITES[galleon.site].where}. Нирці розтирають плечі олією й чекають.`
  return 'Нирці відігріваються на сонці. Ланцюг ще тримає, але вже поскрипує.'
}

const Below = ({ game, galleon, actions }: WorkProps) => {
  const { dive } = galleon
  if (!dive) return null
  const level = levelOf(game.career)
  const inBell = listLifted(dive.lifted)
  return (
    <SceneCard
      titleId="below-title"
      galleon={galleon}
      title="Дзвін на дні"
      story={belowStory(dive.trips)}
    >
      <Air left={dive.air} />
      <ul id="lifts" tabIndex={-1} className="flex flex-col gap-1.5 outline-none">
        {LIFT_IDS.map((lift) => (
          <li key={lift}>
            <LiftButton
              galleon={galleon}
              lift={lift}
              worth={liftedGold(galleon, { ...NOTHING_LIFTED, [lift]: 1 }, level)}
              onLift={() => actions.lift(lift)}
            />
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={actions.raise}
        className={`${SEAL_BUTTON} min-h-11 self-center short:self-start`}
      >
        Підняти дзвін
      </button>
      <p className="text-center font-sans text-xs text-stone-600 short:text-left">
        {inBell
          ? `У дзвоні: ${inBell}, на ${formatDucats(liftedGold(galleon, dive.lifted, level))}. Обірветься ланцюг, і все це пропаде.`
          : 'Що піднято на палубу, те вже твоє.'}
      </p>
    </SceneCard>
  )
}

const belowStory = (trips: number): string => {
  if (trips === 0) return 'У дзвоні темно й тихо. Нирці вдихають глибше й по одному йдуть у трюм.'
  if (trips < 3) return 'Течія погойдує дзвін. Нагорі чекають, коли смикнеш за мотузку.'
  return 'Дихати важко, а ланцюг над головою тріщить дедалі гучніше.'
}

const Air = ({ left }: { left: number }) => (
  <p className="flex items-center justify-center gap-1.5 font-sans text-sm text-stone-800 short:justify-start">
    Повітря
    <span role="img" aria-label={`${left} з ${BELL_AIR} подихів`} className="flex gap-1">
      {Array.from({ length: BELL_AIR }, (_, i) => (
        <span
          key={i}
          className={`h-4 w-4 rounded-full border border-[#3f5a66] ${i < left ? 'bg-[#7f9f9c]' : 'opacity-40'}`}
        />
      ))}
    </span>
  </p>
)

type LiftButtonProps = { galleon: Galleon; lift: LiftId; worth: number; onLift: () => void }

const LiftButton = ({ galleon, lift, worth, onLift }: LiftButtonProps) => {
  const risk = liftRisk(galleon, lift)
  const left = leftInWreck(galleon)[lift]
  const { air } = LIFTS[lift]
  return (
    <button
      type="button"
      onClick={onLift}
      disabled={risk === undefined}
      className="flex min-h-11 w-full items-center gap-3 rounded border border-amber-900/50 bg-[#efe1bd] px-3 py-1 text-left shadow-sm hover:bg-[#f7ecd0] disabled:opacity-45"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold text-stone-900">{LIFT_NAMES[lift]}</span>
        <span className="font-sans text-xs text-stone-600">
          {left === 0
            ? 'Уже забрали.'
            : `Повітря ${air}. ${risk === undefined ? 'Не вистачить дихати.' : `Обрив ${Math.round(risk * 100)}%.`}`}
        </span>
      </span>
      {left > 0 && (
        <span className="shrink-0 font-sans text-sm text-stone-800">{formatDucats(worth)}</span>
      )}
    </button>
  )
}
