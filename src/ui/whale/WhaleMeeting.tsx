import type { ReactNode } from 'react'
import {
  DIVED_LOSS,
  HOURS_ASHORE,
  WHALE_DEED_IDS,
  WHALE_DEEDS,
  type WhaleDeed,
} from '../../data/whale.ts'
import {
  canDo,
  diveRisk,
  isDusk,
  type Shore,
  type WhaleMeeting as Meeting,
} from '../../engine/whale.ts'
import type { GameState } from '../../state/game.ts'
import { poundsAshore } from '../../state/whale.ts'
import { formatAmount, formatSailors } from '../format.ts'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { Overlay } from '../treasure/Overlay.tsx'
import { WhaleScene } from './WhaleScene.tsx'

export type WhaleActions = {
  land: () => void
  /** Sail on past the island, at no cost. */
  pass: () => void
  spend: (deed: WhaleDeed) => void
  /** Back to the boats with what has been gathered. */
  leave: () => void
  /** The outcome is read: sail on. */
  close: () => void
}

type WhaleMeetingProps = { game: GameState; actions: WhaleActions }

/** The island no chart shows: the sighting, the hours on its back, and what came of it. */
export const WhaleMeeting = ({ game, actions }: WhaleMeetingProps) => {
  const whale = game.wonders?.whale
  if (whale?.stage === 'sighted') return <SightedCard whale={whale} actions={actions} />
  if (whale?.stage === 'ashore')
    return <AshoreCard game={game} whale={whale} shore={whale.shore} actions={actions} />
  if (whale?.stage === 'over') return <OverCard whale={whale} onClose={actions.close} />
  return null
}

type SceneCardProps = {
  whale: Meeting
  title: string
  story: string
  /** Leaves the story out on a phone held sideways, where the choices need the room. */
  isBusy?: boolean
  /** Small print: under the picture on a phone held sideways, at the foot of the card elsewhere. */
  note?: string | undefined
  children: ReactNode
}

const SceneCard = ({ whale, title, story, isBusy = false, note, children }: SceneCardProps) => (
  <Overlay titleId="whale-title" className="max-w-xl gap-3 short:max-w-4xl">
    <div className="flex flex-col gap-3 short:flex-row short:gap-4">
      <div className="flex shrink-0 flex-col gap-2 short:w-1/2">
        <WhaleScene whale={whale} className="w-full rounded border border-amber-900/40" />
        {note && <p className="hidden font-sans text-xs text-stone-600 short:block">{note}</p>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 short:gap-2">
        <div className="text-center short:text-left">
          <h2 id="whale-title" className="text-2xl font-bold text-stone-900">
            {title}
          </h2>
          <p className={`text-balance text-stone-700 italic ${isBusy ? 'short:text-sm' : ''}`}>
            {story}
          </p>
        </div>
        {children}
        {note && (
          <p className="text-center font-sans text-xs text-stone-600 short:hidden">{note}</p>
        )}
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

const DEED_NAMES: Record<WhaleDeed, string> = {
  gather: 'Збирати тихо',
  hew: 'Рубати сокирами',
  wait: 'Завмерти',
}

const DEED_NOTES: Record<WhaleDeed, string> = {
  gather: 'Потроху, руками.',
  hew: 'Удвічі більше, але гучно.',
  wait: 'Хай острів заспокоїться.',
}

type AshoreCardProps = WhaleMeetingProps & { whale: Meeting; shore: Shore }

const AshoreCard = ({ game, whale, shore, actions }: AshoreCardProps) => {
  const pounds = poundsAshore(game)
  const isLast = isDusk(shore) || shore.share >= 1
  return (
    <SceneCard
      whale={whale}
      title={ashoreTitle(shore)}
      story={ashoreStory(shore)}
      isBusy
      note={isLast ? undefined : DIVE_NOTE}
    >
      <p className="flex flex-wrap justify-center gap-x-4 font-sans text-sm text-stone-800 tabular-nums short:justify-start">
        <span>
          Амбра в шлюпках: <strong className="text-stone-900">{formatAmount(pounds)} фунтів</strong>
        </span>
        <span>До темряви годин: {HOURS_ASHORE - shore.hours}</span>
      </p>
      {!isLast && (
        <ul className="flex flex-col gap-1.5">
          {WHALE_DEED_IDS.map((deed) => (
            <li key={deed}>
              <button
                type="button"
                onClick={() => actions.spend(deed)}
                disabled={!canDo(shore, deed)}
                className="flex min-h-11 w-full items-center gap-3 rounded border border-amber-900/50 bg-[#efe1bd] px-3 py-1 text-left shadow-sm hover:bg-[#f7ecd0] disabled:opacity-45"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold text-stone-900">{DEED_NAMES[deed]}</span>
                  <span className="font-sans text-xs text-stone-600">{DEED_NOTES[deed]}</span>
                </span>
                <span className="shrink-0 text-right font-sans text-xs text-stone-800">
                  {riskText(shore, deed)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={actions.leave}
        className={`${SEAL_BUTTON} min-h-11 self-center short:self-start`}
      >
        До шлюпок
      </button>
    </SceneCard>
  )
}

const DIVE_NOTE = `Якщо він пірне раніше, пропаде ${Math.round(DIVED_LOSS * 100)}% амбри, а хтось може не виплисти.`

const riskText = (shore: Shore, deed: WhaleDeed): string =>
  WHALE_DEEDS[deed].stir < 0
    ? shore.stir > 0
      ? 'Без ризику'
      : 'Він і так спить'
    : `Пірне: ${Math.round(diveRisk(shore, deed) * 100)}%`

const ashoreTitle = (shore: Shore): string => {
  if (isDusk(shore)) return 'Сутеніє'
  return shore.stir >= 5 ? 'Це не острів!' : 'На дивному березі'
}

const ashoreStory = (shore: Shore): string => {
  if (shore.share >= 1) return 'Усе зібрано до останнього шматка. Час вертатися.'
  if (isDusk(shore)) return 'Сонце сідає. У темряві на цьому березі ніхто не залишиться.'
  if (shore.stir >= 7)
    return 'Берег здіймається й опадає. У воді розплющилося око завбільшки з бочку.'
  if (shore.stir >= 5) return 'Під піском ворухнулося щось живе. Боцман блідне: «Це кит, капітане».'
  if (shore.stir >= 3) return 'Земля під ногами тепла, а з-за кущів ударив струмінь води.'
  if (shore.hours === 0)
    return 'Пісок тонкий, під ним щось гладке. Скрізь лежать сірі пахучі брили.'
  return 'Тихо. Лише хвилі плескають об берег, рівно, наче хтось дихає.'
}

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
