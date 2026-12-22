import type { ReactNode } from 'react'
import * as hud from '../map/HudIcons.tsx'
import type { IconId } from './types.ts'

const INK = '#5a3c20'

const Drawn = ({ className = '', children }: { className?: string; children: ReactNode }) => (
  <svg
    viewBox="-10 -10 20 20"
    className={`shrink-0 ${className}`}
    fill="none"
    stroke={INK}
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

type IconProps = { className?: string }

const ICONS = {
  coin: hud.CoinIcon,
  cask: hud.CaskIcon,
  hull: hud.HullIcon,
  sailor: hud.SailorIcon,
  cannon: hud.CannonIcon,
  dividers: hud.DividersIcon,
  scales: hud.ScalesIcon,
  pennant: hud.PennantIcon,
  anchor: hud.AnchorIcon,
  bread: hud.BreadIcon,
  medicine: hud.MedicineIcon,
  fleet: hud.FleetIcon,
  chest: hud.ChestIcon,
  scroll: hud.ScrollIcon,
  // A square sail bellied by the wind.
  sail: (props: IconProps) => (
    <Drawn {...props}>
      <path d="M-5 -9 V9" strokeWidth="1.8" />
      <path d="M-5 -7 Q7 -7 7 0 Q7 6 -5 6 Q0 0 -5 -7 Z" fill="#efe1bd" />
    </Drawn>
  ),
  hourglass: (props: IconProps) => (
    <Drawn {...props}>
      <path d="M-5 -7 Q-5 -2 0 0 Q5 -2 5 -7 Z M-5 7 Q-5 2 0 0 Q5 2 5 7 Z" fill="#efe1bd" />
      <path d="M-3.4 6.4 Q0 2 3.4 6.4 Z" fill="#b7791f" stroke="none" />
      <path d="M-6.5 -8 H6.5 M-6.5 8 H6.5" strokeWidth="1.8" />
    </Drawn>
  ),
  star: (props: IconProps) => (
    <Drawn {...props}>
      <path
        d="M0 -8.5 L2.5 -3 L8.4 -2.4 L4 1.6 L5.2 7.5 L0 4.5 L-5.2 7.5 L-4 1.6 L-8.4 -2.4 L-2.5 -3 Z"
        fill="#d9a441"
      />
    </Drawn>
  ),
  warning: (props: IconProps) => (
    <Drawn {...props}>
      <path d="M0 -8 L9 7.5 H-9 Z" fill="#e9c9a4" stroke="#8a3a1e" />
      <path d="M0 -2.5 V2.5 M0 5 V5.1" stroke="#8a3a1e" strokeWidth="2" />
    </Drawn>
  ),
} as const satisfies Record<IconId, (props: IconProps) => ReactNode>

export const ArticleIcon = ({
  icon,
  className = 'h-6 w-6',
}: {
  icon: IconId
  className?: string
}) => {
  const Icon = ICONS[icon]
  return <Icon className={className} />
}
