import type { ReactNode } from 'react'
import { NPCS } from '../data/fleet.ts'
import { GOODS } from '../data/goods.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { PORT_FROM, PORT_IDS, PORTS, type PortId } from '../data/ports.ts'
import { PORT_STATE } from '../data/states.ts'
import type { Errand } from '../engine/errands.ts'
import { standingFor, type Passage } from '../engine/passengers.ts'
import { distanceBetween } from '../engine/travel.ts'
import { formatAmount, formatDays, formatPeople } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { LOSS_TEXT } from './theme.ts'
import { errandName } from './useGame.ts'
import { daysLeftText, URGENT_DAYS } from './errandReport.ts'

/** Rows for the promises the player carries: the magistrate's errands and passengers' fares. */

export type PassageRowProps = {
  passage: Passage
  day: number
  isAboard?: boolean
  action?: ReactNode
}

export const PassageRow = ({ passage, day, isAboard = false, action }: PassageRowProps) => {
  const daysLeft = passage.dueDay - day
  const isLate = daysLeft < 0
  return (
    <li className="flex items-center gap-3 rounded border border-amber-900/20 bg-[#f4e9cc]/60 p-2">
      <svg viewBox="-14 -14 28 28" className="h-9 w-9 shrink-0" aria-hidden="true">
        <CoatOfArms stateId={PORT_STATE[passage.to]} x={0} y={0} size={24} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-stone-900">{PORTS[passage.to].name}</p>
        <p className={`truncate text-xs ${isLate ? LOSS_TEXT : 'text-stone-500'}`}>
          {formatPeople(passage.count)}
          {isAboard ? ', на борту' : ''} ·{' '}
          {isLate ? `запізнення ${formatDays(-daysLeft)}` : formatDays(daysLeft)}
          {isLate ? '' : ` · репутація +${standingFor(passage)}`}
        </p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-stone-800 tabular-nums">
        <Coin className="h-4 w-4" />
        {formatAmount(passage.fare)}
      </span>
      {action}
    </li>
  )
}

/** The port closest to a point at sea, to tell the player where a pirate cruises. */
const nearestPort = (at: GeoPoint): PortId =>
  PORT_IDS.reduce((best, each) =>
    distanceBetween(PORT_POSITIONS[each], at) < distanceBetween(PORT_POSITIONS[best], at)
      ? each
      : best,
  )

/** What an errand asks for, in a few words. */
const errandTask = (errand: Errand): string => {
  switch (errand.kind) {
    case 'dispatch':
      return 'Лист, місця не займає'
    case 'hunt': {
      const { name, station } = NPCS[errand.target]
      const type = name.replace(/\s*«.*$/, '')
      const near = PORT_FROM[nearestPort(station.centre)].replace(/^зі? /, '')
      return `${type.charAt(0).toUpperCase()}${type.slice(1)}, розбити біля ${near}`
    }
    case 'cargo':
      return `${GOODS[errand.goodId].name}, ${errand.quantity} од., застава ${formatAmount(errand.value)}`
    case 'contract':
      return errand.voyaged
        ? `Привезти ${errand.quantity} од. однією партією`
        : `Привезти ${errand.quantity} од. однією партією з рейсу`
    case 'supply':
      return errand.voyaged
        ? `Привезти ${errand.quantity} од.`
        : `Привезти ${errand.quantity} од. з рейсу`
  }
}

type ErrandRowProps = { errand: Errand; day: number; action?: ReactNode }

export const ErrandRow = ({ errand, day, action }: ErrandRowProps) => {
  const daysLeft = errand.dueDay - day
  const name = errandName(errand)
  return (
    <li className="flex items-center gap-3 rounded border border-amber-900/20 bg-[#f4e9cc]/60 p-2">
      <svg viewBox="-14 -14 28 28" className="h-9 w-9 shrink-0" aria-hidden="true">
        <CoatOfArms stateId={PORT_STATE[errand.from]} x={0} y={0} size={24} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-balance text-stone-900">
          {name.charAt(0).toUpperCase() + name.slice(1)}
        </p>
        <p className="text-xs text-stone-500">
          {errandTask(errand)} ·{' '}
          <span className={daysLeft <= URGENT_DAYS ? `font-semibold ${LOSS_TEXT}` : ''}>
            {daysLeftText(daysLeft)}
          </span>
        </p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-stone-800 tabular-nums">
        <Coin className="h-4 w-4" />
        {formatAmount(errand.reward)}
      </span>
      {action}
    </li>
  )
}
