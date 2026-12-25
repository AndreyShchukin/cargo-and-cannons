import type { ReactNode } from 'react'
import { levelOf } from '../../engine/career.ts'
import {
  GATHERED_UNSEEN,
  whalePounds,
  type Landing,
  type WhaleMeeting as Meeting,
} from '../../engine/whale.ts'
import { shareOf } from '../../engine/whaleback.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatSailors } from '../format.ts'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { Overlay } from '../treasure/Overlay.tsx'
import { WhaleGame } from './WhaleGame.tsx'
import { WhaleScene } from './WhaleScene.tsx'

export type WhaleActions = {
  land: () => void
  /** Sail on past the island, at no cost. */
  pass: () => void
  /** Off its back again, with what was gathered. */
  finish: (landing: Landing) => void
  /** The outcome is read: sail on. */
  close: () => void
}

type WhaleMeetingProps = { game: GameState; actions: WhaleActions }

/** The island no chart shows: the sighting, the landing on its back, and what came of it. */
export const WhaleMeeting = ({ game, actions }: WhaleMeetingProps) => {
  const whale = game.wonders?.whale
  if (whale?.stage === 'sighted') return <SightedCard whale={whale} actions={actions} />
  if (whale?.stage === 'ashore')
    return (
      <WhaleGame
        seed={whale.seed}
        pounds={whalePounds(whale.seed, levelOf(game.career))}
        onFinish={(run) => actions.finish({ share: shareOf(run), dived: run.end === 'swept' })}
        onCannotShow={() => actions.finish(GATHERED_UNSEEN)}
      />
    )
  if (whale?.stage === 'over') return <OverCard whale={whale} onClose={actions.close} />
  return null
}

type SceneCardProps = { whale: Meeting; title: string; story: string; children: ReactNode }

const SceneCard = ({ whale, title, story, children }: SceneCardProps) => (
  <Overlay titleId="whale-title" className="max-w-xl gap-3 short:max-w-4xl">
    <div className="flex flex-col gap-3 short:flex-row short:gap-4">
      <WhaleScene
        whale={whale}
        className="w-full shrink-0 self-start rounded border border-amber-900/40 short:w-1/2"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3 short:gap-2">
        <div className="text-center short:text-left">
          <h2 id="whale-title" className="text-2xl font-bold text-stone-900">
            {title}
          </h2>
          <p className="text-balance text-stone-700 italic">{story}</p>
        </div>
        {children}
      </div>
    </div>
  </Overlay>
)

const SightedCard = ({ whale, actions }: { whale: Meeting; actions: WhaleActions }) => (
  <SceneCard
    whale={whale}
    title="Острів, якого немає на карті"
    story="До найближчого берега сотні миль, а попереду низька земля з кущами й чайками. Вітер доносить дивний солодкий запах. Старий боцман нюхає повітря: амбра!"
  >
    <p className="text-center font-sans text-sm text-stone-800 short:text-left">
      Амбру купують парфумери й аптекарі, і платять за неї золотом.
    </p>
    <div className="flex flex-wrap items-center justify-center gap-2 short:justify-start">
      <button
        type="button"
        onClick={actions.land}
        className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
      >
        Спустити шлюпки
      </button>
      <button
        type="button"
        onClick={actions.pass}
        className={`${INK_BUTTON} min-h-11 whitespace-nowrap`}
      >
        Плисти далі
      </button>
    </div>
  </SceneCard>
)

type OverCardProps = { whale: Extract<Meeting, { stage: 'over' }>; onClose: () => void }

const OverCard = ({ whale, onClose }: OverCardProps) => (
  <SceneCard
    whale={whale}
    title={whale.dived ? 'Острів пірнув!' : 'Відпливли вчасно'}
    story={
      whale.dived
        ? 'Хвіст завбільшки з вітрило піднявся над водою, і острова не стало. Команда виловлює своїх із хвиль.'
        : 'Позаду острів зітхнув, пустив фонтан і поволі пішов під воду. На палубі довго сміялися, а потім замовкли.'
    }
  >
    <ul className="flex flex-col gap-1 text-center font-sans text-sm text-stone-800 short:text-left">
      {whale.pounds > 0 ? (
        <li className={`font-semibold ${GAIN_TEXT}`}>
          Амбра на борту: {formatAmount(whale.pounds)} фунтів. Її куплять на ринку будь-якого порту.
        </li>
      ) : (
        <li>Амбри на борту немає.</li>
      )}
      {whale.lost > 0 && (
        <li className={LOSS_TEXT}>Море забрало: {formatAmount(whale.lost)} фунтів.</li>
      )}
      {whale.dived && (
        <li className={whale.drowned > 0 ? LOSS_TEXT : ''}>
          {whale.drowned > 0 ? `Загинуло: ${formatSailors(whale.drowned)}.` : 'Уся команда ціла.'}
        </li>
      )}
    </ul>
    <button
      type="button"
      onClick={onClose}
      autoFocus
      className={`${SEAL_BUTTON} min-h-11 self-center short:self-start`}
    >
      Плисти далі
    </button>
  </SceneCard>
)
