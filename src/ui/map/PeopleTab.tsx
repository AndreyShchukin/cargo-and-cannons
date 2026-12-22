import type { ReactNode } from 'react'
import { OFFICER_ROLES, OFFICERS, SAILOR_WAGE, type OfficerRole } from '../../data/crew.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { STEWARDS } from '../../data/stewards.ts'
import { convoysOf } from '../../engine/convoys.ts'
import { dailyWages } from '../../engine/crew.ts'
import type { Drill } from '../../engine/deckBattle.ts'
import { wageFactorOf } from '../../engine/career.ts'
import type { Steward } from '../../engine/stewards.ts'
import type { GameState } from '../../state/game.ts'
import { fleetCaptainTitle, fleetCaptainWages } from '../fleetCaptainText.ts'
import { formatAmount, formatDucats, formatSailors } from '../format.ts'
import { fleetMates } from '../../engine/fleetCaptains.ts'
import { matesLine } from '../matesText.ts'
import { OFFICER_ICON } from '../officerIcons.ts'
import { Stars } from '../StewardSection.tsx'
import { TeamNote } from '../TeamNote.tsx'
import { INK_BUTTON, LOSS_TEXT } from '../theme.ts'
import { FleetIcon, SailorIcon } from './HudIcons.tsx'

type PeopleTabProps = {
  game: GameState
  /** Officers go ashore only in port; at sea there is nowhere to put them. */
  isDocked: boolean
  onDismissOfficer: (role: OfficerRole) => void
}

/** Everyone in the player's pay: crew aboard, stewards ashore and convoy captains at sea. */
export const PeopleTab = ({ game, isDocked, onDismissOfficer }: PeopleTabProps) => {
  const { crew } = game
  const { min, max } = SHIP_TYPES[game.ship.type].crew
  const stewards = PORT_IDS.flatMap((portId) => {
    const steward = game.estate.stewards?.[portId]
    return steward ? [{ portId, steward }] : []
  })
  const stewardWages = stewards.reduce((sum, { steward }) => sum + STEWARDS[steward.skill].wage, 0)
  const captains = convoysOf(game.convoys).flatMap((convoy) =>
    convoy.captain ? [{ convoy, captain: convoy.captain }] : [],
  )
  const captainWages = captains.reduce(
    (sum, { convoy, captain }) => sum + fleetCaptainWages(captain, convoy.sailors),
    0,
  )
  const isShort = crew.sailors < min
  return (
    <>
      <TeamNote crew={crew} />
      <ul className="flex flex-col gap-2 font-sans text-sm">
        <Row
          icon={<SailorIcon className="h-6 w-6" />}
          title={
            <>
              Матроси{' '}
              <span className={`tabular-nums ${isShort ? LOSS_TEXT : ''}`}>{crew.sailors}</span>
            </>
          }
          detail={`Потрібно ${min}–${max}. ${isShort ? 'Замало, щоб вийти з порту. ' : ''}${drillLine(crew.sailors, crew.drill)}Наймають у таверні.`}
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

      {captains.length > 0 && (
        <section className="flex flex-col gap-2 border-t border-amber-900/20 pt-2">
          <h4 className="text-xs tracking-wide text-stone-500 uppercase">Капітани конвоїв</h4>
          <ul className="flex flex-col gap-2 font-sans text-sm">
            {captains.map(({ convoy, captain }) => (
              <Row
                key={convoy.id}
                icon={<FleetIcon className="h-6 w-6" />}
                title={
                  <>
                    «{convoy.name}»{' '}
                    <span className="text-xs font-normal text-stone-600">
                      {fleetCaptainTitle(captain)}
                    </span>
                  </>
                }
                name={captain.name}
                detail={`${SHIP_TYPES[convoy.ship.type].name}, ${formatSailors(convoy.sailors)}. Платня разом з усією командою. ${matesLine(fleetMates(captain))}`}
                wage={fleetCaptainWages(captain, convoy.sailors)}
              />
            ))}
          </ul>
        </section>
      )}

      <p className="flex justify-between border-t border-amber-900/20 pt-2 font-sans text-sm tabular-nums">
        <span className="text-stone-600">Усього на день</span>
        <span className="font-semibold text-stone-900">
          {formatDucats(
            dailyWages(crew, wageFactorOf(game.career)) + stewardWages + captainWages,
          )}
        </span>
      </p>
      {stewards.length > 0 && (
        <p className="-mt-2 font-sans text-xs text-stone-500">
          Управителі беруть платню з міської каси, а коли там порожньо, з банку.
        </p>
      )}
    </>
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
      {(name || action) && (
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 text-stone-700">{name}</p>
          {action}
        </div>
      )}
      <p className="text-xs text-stone-600">{detail}</p>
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

const OfficerIcon = ({ role }: { role: OfficerRole }) => {
  const Mark = OFFICER_ICON[role]
  return <Mark className="h-6 w-6" />
}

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

/** How many of the crew have come through boarding fights, as the captain would say it. */
const drillLine = (sailors: number, drill: Drill | undefined): string => {
  if (!drill) return ''
  const seasoned = Math.round(sailors * drill.seasoned)
  const veterans = Math.round(sailors * drill.veteran)
  const parts = [seasoned > 0 && `бувалих ${seasoned}`, veterans > 0 && `ветеранів ${veterans}`].filter(Boolean)
  return parts.length > 0 ? `З них ${parts.join(', ')}. ` : ''
}
