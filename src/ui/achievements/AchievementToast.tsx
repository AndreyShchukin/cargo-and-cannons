import { useEffect, useRef } from 'react'
import { achievement, type AchievementId } from '../../data/achievements.ts'
import { canClaim, claimBar } from '../../state/achievements.ts'
import type { GameState } from '../../state/game.ts'
import { PARCHMENT_CARD } from '../theme.ts'
import { AchievementSeal } from './AchievementSeal.tsx'
import { claimBarText, rewardText, TIER_NAME } from './achievementText.ts'
import { RewardIcon } from './RewardIcon.tsx'

/** How long the card stays under the HUD, in milliseconds. */
export const TOAST_MS = 6500

type AchievementToastProps = {
  game: GameState
  id: AchievementId
  /** The player has tapped a reward that can be taken now. */
  onClaim: () => void
  onClose: () => void
}

/**
 * An achievement just earned: its seal, name and reward in passing. The game
 * goes on under it; a tap takes the reward if it can be taken here.
 */
export const AchievementToast = ({ game, id, onClaim, onClose }: AchievementToastProps) => {
  const { tier, name, emblem, reward } = achievement(id)
  // The map redraws many times a second under way; only a new card restarts the timer.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const timer = window.setTimeout(() => close.current(), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [id])
  const bar = claimBar(game, reward)
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[calc(146px+env(safe-area-inset-top))] z-[35] flex justify-center pr-16 pl-3 sm:top-[calc(88px+env(safe-area-inset-top))] sm:px-3 short:top-[calc(70px+env(safe-area-inset-top))]">
      <button
        type="button"
        role="status"
        aria-live="polite"
        onClick={() => {
          if (canClaim(game, id)) onClaim()
          onClose()
        }}
        className={`${PARCHMENT_CARD} sea-toast pointer-events-auto flex w-fit max-w-[340px] items-center gap-3 py-2.5 pr-4 pl-3 text-left font-serif ${tier === 'legend' ? 'border-2 !border-[#b7791f]' : ''}`}
        style={{ animationDuration: `${TOAST_MS}ms` }}
      >
        <AchievementSeal tier={tier} emblem={emblem} isEarned size={60} />
        <span className="flex min-w-0 flex-col">
          <span className="font-sans text-xs leading-4 text-stone-600">
            Досягнення · {TIER_NAME[tier]}
          </span>
          <span className="text-lg leading-6 font-bold text-stone-900">{name}</span>
          <span className="mt-0.5 flex items-center gap-1.5 font-sans text-[13px] font-semibold text-[#5a3a1c]">
            <RewardIcon reward={reward} />
            {rewardText(reward)}
          </span>
          <span className="font-sans text-xs leading-4 text-stone-600">
            {bar ? claimBarText(bar) : 'Торкнись, щоб забрати'}
          </span>
        </span>
      </button>
    </div>
  )
}
