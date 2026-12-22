import type { ReactNode } from 'react'
import type { OfficerRole } from '../data/crew.ts'
import {
  CauldronIcon,
  DividersIcon,
  MortarIcon,
  ScalesIcon,
  SwordsIcon,
} from './map/HudIcons.tsx'

/** The mark of each helper, the same in the tavern and on the crew card. */
export const OFFICER_ICON = {
  navigator: DividersIcon,
  merchant: ScalesIcon,
  cook: CauldronIcon,
  surgeon: MortarIcon,
  lieutenant: SwordsIcon,
} as const satisfies Record<OfficerRole, (props: { className?: string }) => ReactNode>
