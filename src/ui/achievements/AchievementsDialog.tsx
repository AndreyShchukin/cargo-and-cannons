import { useEffect, useRef, useState } from 'react'
import {
  ACHIEVEMENT_CHAPTER_IDS,
  ACHIEVEMENT_CHAPTERS,
  ACHIEVEMENT_IDS,
  achievement,
  achievementsIn,
  isHidden,
  TIER_IDS,
  type AchievementChapterId,
  type AchievementId,
  type Tier,
} from '../../data/achievements.ts'
import {
  claimableCount,
  claimBar,
  earnedOn,
  isClaimed,
  isWaiting,
  progressOf,
} from '../../state/achievements.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount } from '../format.ts'
import { SkillIcon } from '../map/SkillIcons.tsx'
import { useSkillFit, type SkillLayout } from '../map/skillTree.ts'
import { SEAL_BUTTON } from '../theme.ts'
import { AchievementSeal } from './AchievementSeal.tsx'
import { claimBarText, rewardText, shortRewardText, TIER_NAME } from './achievementText.ts'
import { RewardIcon } from './RewardIcon.tsx'
import { WaitingBadge } from './WaitingBadge.tsx'

type AchievementsDialogProps = {
  game: GameState
  onClaim: (id: AchievementId) => void
  onClaimAll: () => void
  onClose: () => void
}

const isEarned = (game: GameState, id: AchievementId): boolean => earnedOn(game, id) !== undefined

const earnedAmong = (game: GameState, ids: readonly AchievementId[]): number =>
  ids.filter((id) => isEarned(game, id)).length

const waitingAmong = (game: GameState, ids: readonly AchievementId[]): number =>
  ids.filter((id) => isWaiting(game, id)).length

/** Rewards to take first, then what is still to be done, then what is over and done with. */
const orderOf = (game: GameState, id: AchievementId): number =>
  isWaiting(game, id) ? 0 : isClaimed(game, id) ? 2 : 1

/**
 * Every achievement in chapters, with its reward. The chapters are always all in
 * sight: a column on a computer, a block of nine over the list on an upright
 * phone and beside it on a phone on its side.
 */
export const AchievementsDialog = ({
  game,
  onClaim,
  onClaimAll,
  onClose,
}: AchievementsDialogProps) => {
  const { layout } = useSkillFit()
  const [chapter, setChapter] = useState<AchievementChapterId>(
    () => ACHIEVEMENT_CHAPTER_IDS.find((id) => waitingAmong(game, achievementsIn(id)) > 0) ?? 'trade',
  )
  useEffect(() => {
    // Caught first and kept from the captain's window underneath, which has keys of its own.
    const onKey = (event: KeyboardEvent) => {
      event.stopImmediatePropagation()
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const list = useRef<HTMLDivElement>(null)
  const show = (id: AchievementChapterId) => {
    setChapter(id)
    list.current?.scrollTo({ top: 0 })
  }
  const ids = achievementsIn(chapter).sort((a, b) => orderOf(game, a) - orderOf(game, b))
  const isTall = layout === 'tall'
  const isDesk = layout === 'desk'

  const title = (
    <h1
      id="achievements-title"
      className={`font-bold text-[#5a3a1c] ${isTall ? 'text-2xl leading-8' : isDesk ? 'text-[26px] leading-8' : 'text-xl leading-6'}`}
    >
      Досягнення
    </h1>
  )
  const claimAll = <ClaimAllButton count={claimableCount(game)} onClaimAll={onClaimAll} />
  const tabs = ACHIEVEMENT_CHAPTER_IDS.map((id) => (
    <ChapterTab key={id} game={game} id={id} isShown={id === chapter} layout={layout} onShow={show} />
  ))
  const cards = (
    <ul
      className={`grid content-start gap-2.5 p-1 ${isDesk ? 'auto-rows-[minmax(168px,auto)] grid-cols-[repeat(auto-fill,minmax(264px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))]'}`}
    >
      {ids.map((id) =>
        isHidden(id) && !isEarned(game, id) ? (
          <SecretCard key={id} tier={achievement(id).tier} isLarge={isDesk} />
        ) : (
          <AchievementCard
            key={id}
            game={game}
            id={id}
            isLarge={isDesk}
            onClaim={() => onClaim(id)}
          />
        ),
      )}
    </ul>
  )
  const heading = (
    <header className={`flex items-baseline gap-2 pl-1 ${isTall ? '-mb-1' : 'pr-10'}`}>
      <h2
        className={`font-bold text-stone-900 ${isDesk ? 'text-[22px] leading-8' : 'text-lg leading-6'}`}
      >
        {ACHIEVEMENT_CHAPTERS[chapter].name}
      </h2>
      <span className="font-sans text-sm text-stone-600 tabular-nums">
        {earnedAmong(game, ids)} з {ids.length}
      </span>
    </header>
  )
  const scroller = 'min-h-0 flex-1 overflow-y-auto overscroll-contain'

  return (
    <div
      role="presentation"
      onClick={onClose}
      className="skill-window absolute inset-0 z-40 flex items-center justify-center bg-[#1f130a]/70 safe-p-2"
    >
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="achievements-title"
        onClick={(event) => event.stopPropagation()}
        className={`relative flex h-full w-full overflow-hidden rounded-md border-4 border-double border-[#7b3306]/70 bg-[#f4e9cc] font-serif text-stone-800 shadow-xl ${isTall ? 'max-w-[820px] flex-col gap-2 p-3' : isDesk ? 'max-h-[744px] max-w-[1240px] gap-4 p-5' : 'gap-4 p-2.5'}`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити"
          className="absolute top-1 right-1 z-10 flex h-11 w-11 items-center justify-center text-3xl leading-none text-stone-500 hover:text-stone-900"
        >
          ×
        </button>
        {isTall ? (
          <>
            {title}
            <Total game={game} />
            <Tally game={game} />
            {claimAll}
            <nav className="grid shrink-0 grid-cols-3 gap-1.5 pt-1 sm:grid-cols-5">{tabs}</nav>
            {heading}
            <div ref={list} className={`-mx-1 -mb-3 pb-3 ${scroller}`}>
              {cards}
            </div>
          </>
        ) : (
          <>
            <aside
              className={`flex min-h-0 shrink-0 flex-col ${isDesk ? 'w-[270px] gap-3' : 'w-[212px] gap-1.5'}`}
            >
              {title}
              <Total game={game} />
              {isDesk && <Tally game={game} />}
              <nav
                className={`-mr-1.5 min-h-0 flex-1 overflow-y-auto pt-1.5 pr-1.5 ${isDesk ? 'flex flex-col gap-1' : 'grid grid-cols-3 content-start gap-1.5'}`}
              >
                {tabs}
              </nav>
              {claimAll}
            </aside>
            <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
              {heading}
              <div ref={list} className={`-mb-2 pb-2 ${scroller}`}>
                {cards}
              </div>
            </section>
          </>
        )}
      </article>
    </div>
  )
}

const Bar = ({ share, height }: { share: number; height: number }) => (
  <span
    className="block flex-1 overflow-hidden rounded-full border border-[#7b3306]/40 bg-[#e9dab2]"
    style={{ height }}
  >
    <span
      className="block h-full rounded-full bg-gradient-to-b from-[#a9763e] to-[#7a4a22]"
      style={{ width: `${share * 100}%` }}
    />
  </span>
)

const Total = ({ game }: { game: GameState }) => {
  const earned = earnedAmong(game, ACHIEVEMENT_IDS)
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-sans text-[13px] text-stone-700 tabular-nums">
        Здобуто <b className="text-stone-900">{earned}</b> з {ACHIEVEMENT_IDS.length}
      </span>
      <div className="flex">
        <Bar share={earned / ACHIEVEMENT_IDS.length} height={10} />
      </div>
    </div>
  )
}

/** How many of each tier are earned, under their seals; a low window has no room for them. */
const Tally = ({ game }: { game: GameState }) => (
  <ul className="flex justify-between [@media(max-height:779px)]:hidden">
    {TIER_IDS.map((tier) => {
      const ids = ACHIEVEMENT_IDS.filter((id) => achievement(id).tier === tier)
      const earned = earnedAmong(game, ids)
      return (
        <li
          key={tier}
          className="flex flex-col items-center font-sans text-xs text-stone-700 tabular-nums"
        >
          <AchievementSeal tier={tier} emblem="pardoned" isEarned={earned > 0} size={42} />
          <span className="sr-only">{TIER_NAME[tier]}: </span>
          {earned}/{ids.length}
        </li>
      )
    })}
  </ul>
)

const ClaimAllButton = ({ count, onClaimAll }: { count: number; onClaimAll: () => void }) => (
  <button
    type="button"
    onClick={onClaimAll}
    disabled={count === 0}
    className={`${SEAL_BUTTON} min-h-11 w-full shrink-0 !px-2 whitespace-nowrap`}
  >
    {count > 0 ? `Забрати всі нагороди · ${count}` : 'Забрати всі нагороди'}
  </button>
)

type ChapterTabProps = {
  game: GameState
  id: AchievementChapterId
  isShown: boolean
  layout: SkillLayout
  onShow: (id: AchievementChapterId) => void
}

const ChapterTab = ({ game, id, isShown, layout, onShow }: ChapterTabProps) => {
  const ids = achievementsIn(id)
  const { name, tab, emblem } = ACHIEVEMENT_CHAPTERS[id]
  const isDesk = layout === 'desk'
  return (
    <button
      type="button"
      aria-label={`${name}: ${earnedAmong(game, ids)} з ${ids.length}`}
      title={name}
      aria-pressed={isShown}
      onClick={() => onShow(id)}
      className={`relative flex items-center rounded border ${isDesk ? 'min-h-9 max-h-11 w-full flex-1 gap-2 px-2.5 text-left' : 'min-h-11 min-w-0 justify-center gap-1.5 px-1'} ${isShown ? 'border-[#2a170a] bg-[#5a3a1c] text-amber-100' : 'border-[#7b3306]/40 bg-[#efe1bd] text-stone-800 hover:bg-[#f7ecd0]'}`}
    >
      <SkillIcon
        skill={emblem}
        className={`shrink-0 ${layout === 'tall' ? 'h-5 w-5' : 'h-6 w-6'}`}
      />
      {layout !== 'wide' && (
        <span
          className={`leading-[18px] font-semibold whitespace-nowrap ${isDesk ? 'text-[15px]' : 'text-sm'}`}
        >
          {isDesk ? name : tab}
        </span>
      )}
      {layout !== 'tall' && (
        <span className={`font-sans text-xs tabular-nums opacity-80 ${isDesk ? 'ml-auto' : ''}`}>
          {earnedAmong(game, ids)}/{ids.length}
        </span>
      )}
      <WaitingBadge count={waitingAmong(game, ids)} />
    </button>
  )
}

/** A hidden achievement not yet earned: how hard it is, and nothing more. */
const SecretCard = ({ tier, isLarge }: { tier: Tier; isLarge: boolean }) => (
  <li className="flex gap-3 rounded-md border border-[#7b3306]/25 bg-[#efe1bd]/45 p-2.5">
    <span
      className={`flex shrink-0 flex-col items-center gap-0.5 ${isLarge ? 'w-[74px]' : 'w-[62px]'}`}
    >
      <AchievementSeal tier={tier} isEarned={false} size={isLarge ? 74 : 62} />
      <span className="font-sans text-xs leading-4 text-stone-600">{TIER_NAME[tier]}</span>
    </span>
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <h3 className="text-[17px] leading-[21px] font-bold text-stone-900">???</h3>
      <p className="font-sans text-[13px] leading-[17px] text-stone-700">
        Умову видно лише після здобуття
      </p>
    </div>
  </li>
)

type AchievementCardProps = {
  game: GameState
  id: AchievementId
  isLarge: boolean
  onClaim: () => void
}

const AchievementCard = ({ game, id, isLarge, onClaim }: AchievementCardProps) => {
  const { tier, name, how, emblem, goal, reward } = achievement(id)
  const day = earnedOn(game, id)
  const isReady = isWaiting(game, id)
  const frame = isReady
    ? 'border-[#b7791f] bg-[#fffaf0] shadow-[0_0_0_2px_rgba(217,164,65,0.35)]'
    : day !== undefined
      ? 'border-[#7b3306]/40 bg-[#fbf5e4]'
      : 'border-[#7b3306]/25 bg-[#efe1bd]/45'
  return (
    <li className={`relative flex flex-col gap-2 rounded-md border p-2.5 ${frame}`}>
      <div className="flex flex-1 gap-3">
        <span
          className={`flex shrink-0 flex-col items-center gap-0.5 ${isLarge ? 'w-[74px]' : 'w-[62px]'}`}
        >
          <AchievementSeal
            tier={tier}
            emblem={emblem}
            isEarned={day !== undefined}
            size={isLarge ? 74 : 62}
          />
          <span className="font-sans text-xs leading-4 text-stone-600">{TIER_NAME[tier]}</span>
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="text-[17px] leading-[21px] font-bold text-stone-900">{name}</h3>
          <p className="font-sans text-[13px] leading-[17px] text-stone-700">{how}</p>
          <div className="mt-auto flex flex-col gap-1.5 pt-1">
            {goal > 1 && day === undefined && (
              <span className="flex items-center gap-2 font-sans text-xs whitespace-nowrap text-stone-600 tabular-nums">
                <Bar share={progressOf(game, id) / goal} height={6} />
                {formatAmount(progressOf(game, id))} з {formatAmount(goal)}
              </span>
            )}
            {!isReady && (
              <span
                className={`flex items-center gap-1.5 font-sans text-[13px] font-semibold ${day === undefined ? 'text-[#5a3a1c]' : 'text-[#4f6b2a]'}`}
              >
                {day === undefined ? <RewardIcon reward={reward} /> : '✓'} {rewardText(reward)}
                {day !== undefined && ` · день ${formatAmount(day)}`}
              </span>
            )}
          </div>
        </div>
      </div>
      {isReady && <ClaimButton game={game} id={id} onClaim={onClaim} />}
    </li>
  )
}

/** Takes the reward, or says in its place why it has to wait. */
const ClaimButton = ({
  game,
  id,
  onClaim,
}: {
  game: GameState
  id: AchievementId
  onClaim: () => void
}) => {
  const { reward } = achievement(id)
  const bar = claimBar(game, reward)
  if (bar)
    return (
      <>
        <span className="flex items-center gap-1.5 font-sans text-[13px] font-semibold text-[#5a3a1c]">
          <RewardIcon reward={reward} /> {rewardText(reward)}
        </span>
        <span className="-mt-1 font-sans text-[13px] leading-[17px] text-stone-600">
          {claimBarText(bar)}
        </span>
      </>
    )
  return (
    <button
      type="button"
      onClick={onClaim}
      className={`${SEAL_BUTTON} flex min-h-11 items-center justify-center gap-1.5 !px-2 !py-1 text-[15px] whitespace-nowrap`}
    >
      Забрати <RewardIcon reward={reward} /> {shortRewardText(reward)}
    </button>
  )
}
