import { useEffect, type ReactNode } from 'react'
import { CHAIN_CRACKS, DIVER, DIVES, GUNS_A_LOAD, WRECK_SITES } from '../../data/galleon.ts'
import { levelOf } from '../../engine/career.ts'
import type { LoadId } from '../../engine/diving.ts'
import {
  countLoads,
  diveSetup,
  diveUnseen,
  isDivingOver,
  leftInWreck,
  loadsGold,
  type DiveOutcome,
  type Galleon,
} from '../../engine/galleon.ts'
import type { GameState } from '../../state/game.ts'
import { formatDucats } from '../format.ts'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { Overlay } from '../treasure/Overlay.tsx'
import { DiveGame } from './DiveGame.tsx'
import { DiveScene } from './DiveScene.tsx'

export type GalleonActions = {
  dive: () => void
  /** The dive is over: what it brought. */
  finish: (outcome: DiveOutcome) => void
  leave: () => void
}

/** «скринь срібла 3, гармат 2, скарбничка з каюти» */
const listLoads = (loads: readonly LoadId[]): string => {
  const { chest, guns, cabin } = countLoads(loads)
  return [
    chest > 0 && `скринь срібла ${chest}`,
    guns > 0 && `гармат ${guns * GUNS_A_LOAD}`,
    cabin > 0 && 'скарбничка з каюти',
  ]
    .filter(Boolean)
    .join(', ')
}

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
          <p className="text-balance text-stone-700 italic">{story}</p>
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
      Дзвін можна спускати {DIVES} рази, раз на день. Від нього нирець пливе до галеона на одному
      подиху, {DIVER.breath} секунд.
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

/** Work over the wreck: on deck between dives, and the dives themselves. */
export const DivingCard = ({ game, actions }: DivingCardProps) => {
  const galleon = game.wonders?.galleon
  // After each dive the keyboard is taken back to the buttons on deck.
  const isDown = galleon?.isBelow === true
  useEffect(() => {
    if (!isDown) document.getElementById('bell-button')?.focus()
  }, [isDown])
  if (!galleon) return null
  if (!galleon.isBelow) return <OnDeck game={game} galleon={galleon} actions={actions} />
  return (
    <DiveGame
      setup={diveSetup(galleon)}
      worthOf={(loads) => loadsGold(galleon, loads, levelOf(game.career))}
      onFinish={actions.finish}
      onCannotShow={() => actions.finish(diveUnseen(galleon))}
    />
  )
}

type WorkProps = DivingCardProps & { galleon: Galleon }

const OnDeck = ({ game, galleon, actions }: WorkProps) => {
  const isOver = isDivingOver(galleon)
  const { parted } = galleon
  const level = levelOf(game.career)
  const raised = listLoads(galleon.raised)
  return (
    <SceneCard
      titleId="deck-title"
      galleon={galleon}
      title={deckTitle(galleon)}
      story={deckStory(galleon)}
    >
      {parted && (
        <p className={`text-center font-sans text-sm font-semibold short:text-left ${LOSS_TEXT}`}>
          {listLoads(parted.lost)
            ? `З дзвоном пропало: ${listLoads(parted.lost)}.`
            : 'Дзвін пропав порожнім.'}{' '}
          {parted.drowned > 0 ? 'Один нирець не виринув.' : 'Нирці виринули живі.'}
        </p>
      )}
      {!isOver && galleon.dives > 0 && (
        <p className="text-center font-sans text-sm text-stone-800 short:text-left">
          Ланцюг цілий на <strong>{Math.round(galleon.chain * 100)}%</strong>.
        </p>
      )}
      <p className="text-center font-sans text-sm text-stone-800 short:text-left">
        {raised ? (
          <>
            На палубі: {raised}. Разом{' '}
            <strong className="text-stone-900">
              {formatDucats(loadsGold(galleon, galleon.raised, level))}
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
    return leftInWreck(galleon).length > 0
      ? 'Ланцюг протерся, спускати дзвін удруге ніхто не візьметься.'
      : 'У галеоні лишилися самі краби. Чистіше вже не прибереш.'
  if (galleon.dives === 0)
    return `Галеон лежить ${WRECK_SITES[galleon.site].where}. Нирці розтирають плечі олією й чекають.`
  if (galleon.chain < CHAIN_CRACKS)
    return 'Нирці перезираються. Ланцюг стерся до блиску, і довго він не протримає.'
  return 'Нирці відігріваються на сонці. Ланцюг ще тримає, але вже поскрипує.'
}
