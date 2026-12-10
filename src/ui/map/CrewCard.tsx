import type { ReactNode } from 'react'
import { OFFICER_ROLES, OFFICERS, SAILOR_WAGE, type OfficerRole } from '../../data/crew.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { STEWARDS } from '../../data/stewards.ts'
import { dailyWages } from '../../engine/crew.ts'
import type { Steward } from '../../engine/stewards.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { Stars } from '../StewardSection.tsx'
import { INK_BUTTON, LOSS_TEXT, PARCHMENT_CARD } from '../theme.ts'
import { DividersIcon, SailorIcon, ScalesIcon } from './HudIcons.tsx'

type CrewCardProps = {
  game: GameState
  /** Officers go ashore only in port; at sea there is nowhere to put them. */
  isDocked: boolean
  onDismissOfficer: (role: OfficerRole) => void
  onClose: () => void
}

/** Everyone in the player's pay, opened from the sailors in the HUD: crew aboard and stewards ashore. */
export const CrewCard = ({ game, isDocked, onDismissOfficer, onClose }: CrewCardProps) => {
  const { crew } = game
  const { min, max } = SHIP_TYPES[game.ship.type].crew
  const stewards = PORT_IDS.flatMap((portId) => {
    const steward = game.estate.stewards?.[portId]
    return steward ? [{ portId, steward }] : []
  })
  const stewardWages = stewards.reduce((sum, { steward }) => sum + STEWARDS[steward.skill].wage, 0)
  const isShort = crew.sailors < min
  return (
    <div
      className={`${PARCHMENT_CARD} flex max-h-[calc(100dvh-var(--hud-bottom,4.5rem)-1.5rem)] flex-col gap-3 overflow-y-auto px-4 py-3 font-serif`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold text-stone-900">Команда</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xl leading-none text-stone-500 hover:text-stone-900"
          aria-label="Закрити"
        >
          ×
        </button>
      </div>

      <ul className="flex flex-col gap-2 font-sans text-sm">
        <Row
          icon={<SailorIcon className="h-6 w-6" />}
          title={
            <>
              Матроси{' '}
              <span className={`tabular-nums ${isShort ? LOSS_TEXT : ''}`}>{crew.sailors}</span>
            </>
          }
          detail={`Потрібно ${min}–${max}. ${isShort ? 'Замало, щоб вийти з порту. ' : ''}Наймають у таверні.`}
          wage={crew.sailors * SAILOR_WAGE}
        />
        {OFFICER_ROLES.map((role) => {
          const officer = crew[role]
          if (!officer) return null
          const { title, wage, effect } = OFFICERS[role]
          return (
            <Row
              key={role}
              icon={<OfficerIcon role={role} />}
              title={title}
              name={officer.name}
              detail={effect}
              wage={wage}
              action={
                isDocked ? (
                  <button
                    type="button"
                    onClick={() => onDismissOfficer(role)}
                    className={`${INK_BUTTON} whitespace-nowrap`}
                  >
                    Звільнити
                  </button>
                ) : undefined
              }
            />
          )
        })}
      </ul>
      {OFFICER_ROLES.every((role) => !crew[role]) && (
        <p className="font-sans text-xs text-stone-500">
          Офіцерів немає. Штурмана чи купця можна знайти в таверні.
        </p>
      )}

      <section className="flex flex-col gap-2 border-t border-amber-900/20 pt-2">
        <h4 className="text-xs tracking-wide text-stone-500 uppercase">Управителі</h4>
        {stewards.length === 0 ? (
          <p className="font-sans text-xs text-stone-500">
            Немає. Управителя для складу чи дому наймають у таверні того порту.
          </p>
        ) : (
          <ul className="flex flex-col gap-2 font-sans text-sm">
            {stewards.map(({ portId, steward }) => (
              <Row
                key={portId}
                icon={<LedgerIcon className="h-6 w-6" />}
                title={
                  <>
                    {PORTS[portId].name} <Stars skill={steward.skill} />
                  </>
                }
                name={steward.name}
                detail={lastDay(steward, portId, game.day)}
                wage={STEWARDS[steward.skill].wage}
              />
            ))}
          </ul>
        )}
      </section>

      <p className="flex justify-between border-t border-amber-900/20 pt-2 font-sans text-sm tabular-nums">
        <span className="text-stone-600">Усього на день</span>
        <span className="font-semibold text-stone-900">
          {formatDucats(dailyWages(crew) + stewardWages)}
        </span>
      </p>
      {stewards.length > 0 && (
        <p className="-mt-2 font-sans text-xs text-stone-500">
          Управителі беруть платню з міської каси, а коли там порожньо, з банку.
        </p>
      )}
    </div>
  )
}

type RowProps = {
  icon: ReactNode
  title: ReactNode
  /** Who it is, on a line of its own so long names are never cut. */
  name?: string
  detail: string
  wage: number
  action?: ReactNode
}

const Row = ({ icon, title, name, detail, wage, action }: RowProps) => (
  <li className="flex items-start gap-2">
    <span className="mt-0.5 shrink-0 text-[#5a3a1c]">{icon}</span>
    <div className="min-w-0 flex-1">
      <p className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 font-semibold text-stone-900">{title}</span>
        <span className="shrink-0 text-xs whitespace-nowrap text-stone-500 tabular-nums">
          {formatAmount(wage)} дук./день
        </span>
      </p>
      {name && <p className="text-stone-700">{name}</p>}
      <p className="text-xs text-stone-600">{detail}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  </li>
)

/** An account book with a quill: a steward. */
const LedgerIcon = ({ className }: { className: string }) => (
  <svg
    viewBox="-10 -10 20 20"
    className={`shrink-0 ${className}`}
    fill="none"
    stroke="#5a3c20"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M-7 -7 H4 V8 H-7 Z" fill="#efe1bd" />
    <path d="M-4.5 -3 H1.5 M-4.5 0 H1.5 M-4.5 3 H0" strokeWidth="1" />
    <path d="M8 -9 L2 5" />
  </svg>
)

const OfficerIcon = ({ role }: { role: OfficerRole }) =>
  role === 'navigator' ? (
    <DividersIcon className="h-6 w-6" />
  ) : (
    <ScalesIcon className="h-6 w-6" />
  )

/** A line on what the steward did last, short enough for the card. */
const lastDay = (steward: Steward, portId: PortId, today: number): string => {
  const last = steward.last
  if (!last) return 'Ще не працював: почне з наступного дня.'
  const sold = last.sold.reduce((sum, deal) => sum + deal.ducats, 0)
  const bought = last.bought.reduce((sum, deal) => sum + deal.ducats, 0)
  const when = last.day === today ? 'Сьогодні' : `День ${last.day}`
  const parts = [
    sold > 0 && `продав на ${formatDucats(sold)}`,
    bought > 0 && `купив на ${formatDucats(bought)}`,
    last.sent > 0 && `у банк ${formatDucats(last.sent)}`,
  ].filter(Boolean)
  return `${when}: ${parts.length > 0 ? parts.join(', ') : 'угод не було'}. Накази в Господарстві (${PORTS[portId].name}).`
}
