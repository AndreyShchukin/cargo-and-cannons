import type { Reward } from '../../data/achievements.ts'
import { Coin, GoodIcon } from '../GoodIcon.tsx'
import { CannonIcon, CaskIcon } from '../map/HudIcons.tsx'

const Star = ({ className }: { className: string }) => (
  <svg viewBox="-10 -10 20 20" className={className} aria-hidden="true">
    <path
      d="M0 -9 L2.6 -3 L9 -2.6 L4.2 1.8 L5.8 8 L0 4.6 L-5.8 8 L-4.2 1.8 L-9 -2.6 L-2.6 -3Z"
      fill="#d9a441"
      stroke="#80560f"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
)

export const RewardIcon = ({ reward }: { reward: Reward }) => {
  switch (reward.kind) {
    case 'ducats':
      return <Coin className="h-4 w-4 shrink-0" />
    case 'xp':
      return <Star className="h-4 w-4 shrink-0" />
    case 'goods':
      return <GoodIcon goodId={reward.goodId} className="h-6 w-6 shrink-0" />
    case 'provisions':
      return <CaskIcon className="h-5 w-5 shrink-0" />
    case 'cannons':
      return <CannonIcon className="h-5 w-5 shrink-0" />
  }
}
