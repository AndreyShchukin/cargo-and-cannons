import type { ReactNode } from 'react'
import type { PortId } from '../../data/ports.ts'
import type { OfficerRole } from '../../data/crew.ts'
import type { GameState } from '../../state/game.ts'
import { CrewDeck } from '../deck/CrewDeck.tsx'
import { CaptainDesk } from '../desk/CaptainDesk.tsx'
import { PortsView } from '../holdings/PortsView.tsx'
import { PARCHMENT_CARD } from '../theme.ts'
import { ChestIcon, CoinIcon, SailorIcon } from './HudIcons.tsx'

const HOLDINGS_TABS = ['ports', 'people', 'money'] as const

export type HoldingsTab = (typeof HOLDINGS_TABS)[number]

const TAB_LOOKS = {
  ports: { label: 'Порти', Icon: ChestIcon },
  people: { label: 'Люди', Icon: SailorIcon },
  money: { label: 'Гроші', Icon: CoinIcon },
} as const satisfies Record<HoldingsTab, { label: string; Icon: (p: { className?: string }) => ReactNode }>

type HoldingsCardProps = {
  game: GameState
  tab: HoldingsTab
  onTab: (tab: HoldingsTab) => void
  onDismissOfficer: (role: OfficerRole) => void
  onOpenFleet: () => void
  /** Goes to a port: into it when the ship lies there, else a course to it. */
  onGoTo: (portId: PortId) => void
  onClose: () => void
}

/**
 * Everything the player owns and keeps, in one place: what lies in which
 * port, who is in their pay, and what a day costs and brings in.
 */
export const HoldingsCard = ({
  game,
  tab,
  onTab,
  onDismissOfficer,
  onOpenFleet,
  onGoTo,
  onClose,
}: HoldingsCardProps) => (
  <div
    className={`${PARCHMENT_CARD} flex max-h-[calc(100dvh-var(--hud-right-bottom,4.5rem)-1.5rem)] flex-col gap-2 px-4 py-3 font-serif`}
  >
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="font-semibold text-stone-900">Володіння</h3>
      <button
        type="button"
        onClick={onClose}
        className="text-xl leading-none text-stone-500 hover:text-stone-900"
        aria-label="Закрити"
      >
        ×
      </button>
    </div>
    <div role="tablist" className="flex gap-1 border-b border-amber-900/25 font-sans text-sm">
      {HOLDINGS_TABS.map((id) => {
        const { label, Icon } = TAB_LOOKS[id]
        const isActive = id === tab
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onTab(id)}
            className={`-mb-px flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-t border px-2 whitespace-nowrap ${
              isActive
                ? 'border-amber-900/25 border-b-[#f4e9cc] bg-[#f4e9cc] font-semibold text-stone-900'
                : 'border-transparent text-stone-600 hover:text-stone-900'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        )
      })}
    </div>
    <div role="tabpanel" className="flex min-h-0 flex-col">
      {tab === 'ports' && <PortsView game={game} onGoTo={onGoTo} />}
      {tab === 'people' && (
        <CrewDeck game={game} onDismissOfficer={onDismissOfficer} onOpenFleet={onOpenFleet} />
      )}
      {tab === 'money' && (
        <CaptainDesk game={game} initialSpot={{ kind: 'scales' }} onGoTo={onGoTo} />
      )}
    </div>
  </div>
)
