import type { ReactNode } from 'react'
import { RACE_DAYS } from '../../data/regatta.ts'
import { PORT_STATE } from '../../data/states.ts'
import type { PortId } from '../../data/ports.ts'
import { formatAmount } from '../format.ts'
import { CoatOfArms } from '../map/CoatOfArms.tsx'

const MEDALS: Record<number, { fill: string; edge: string }> = {
  1: { fill: '#f0c65a', edge: '#80560f' },
  2: { fill: '#dcdcd2', edge: '#6a6a60' },
  3: { fill: '#d99a62', edge: '#6b3c16' },
}
const PLAIN_MEDAL = { fill: '#efe1bd', edge: '#8a6440' }

export const Medal = ({ place }: { place: number }) => {
  const { fill, edge } = MEDALS[place] ?? PLAIN_MEDAL
  return (
    <span
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-sans text-[13px] font-bold text-[#2f1e0f] tabular-nums"
      style={{ background: fill, borderColor: edge }}
    >
      {place}
    </span>
  )
}

/** The arms of the port's country beside the name of what is shown. */
export const RegattaHead = ({
  portId,
  title,
  note,
}: {
  portId: PortId
  title: string
  note: string
}) => (
  <header className="flex items-center gap-3">
    <svg viewBox="-12 -13 24 27" className="h-11 w-10 shrink-0 short:h-9 short:w-8" aria-hidden="true">
      <CoatOfArms stateId={PORT_STATE[portId]} x={0} y={0} size={24} />
    </svg>
    <div className="min-w-0">
      <h1 className="text-2xl leading-7 font-bold text-[#2f1e0f] lg:text-3xl short:text-xl short:leading-6">
        {title}
      </h1>
      <p className="text-[15px] leading-5 text-stone-600 italic">{note}</p>
    </div>
  </header>
)

type RegattaFrameProps = {
  head: ReactNode
  children: ReactNode
  foot: ReactNode
  /** The view of the harbour, told how much of its right side the paper covers. */
  scene: (coveredRight: number) => ReactNode
  /** On a wide screen the paper lies over the picture; on a phone they share the screen. */
  isWide: boolean
}

const PAPER = 'border-[#8a6440] bg-[#f4e9cc] text-stone-800'
const PAPER_WIDTH = 432

/**
 * The harbour and the paper about the race: side by side on a phone held
 * sideways, one over the other on one held upright, the paper laid on the
 * picture on a big screen.
 */
export const RegattaFrame = ({ head, children, foot, scene, isWide }: RegattaFrameProps) => (
  <main className="themed-cursors fixed inset-0 flex flex-col overflow-hidden bg-[#1f3f4b] safe-px-0 pt-[env(safe-area-inset-top)] font-serif select-none short:flex-row lg:block!">
    <div className="relative h-[42%] shrink-0 short:h-full short:w-[48%] lg:absolute! lg:inset-0 lg:h-full! lg:w-full!">
      {scene(isWide ? PAPER_WIDTH : 0)}
    </div>
    <section
      className={`relative z-20 flex min-h-0 flex-1 flex-col border-t-2 short:border-t-0 short:border-l-2 lg:absolute lg:top-6 lg:right-6 lg:bottom-6 lg:w-[384px] lg:rounded-md lg:border-2! lg:shadow-[0_12px_30px_rgba(0,0,0,.45)] ${PAPER}`}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pt-3 pb-2 lg:gap-4 lg:p-5">
        {head}
        {children}
      </div>
      <footer className="flex flex-col gap-1 border-t border-[#8a6440]/40 bg-[#efe1bd] px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:rounded-b lg:px-5 lg:py-3">
        {foot}
      </footer>
    </section>
  </main>
)

type WealthChartProps = {
  wealth: readonly number[]
  label: string
  /** Another race to compare with, drawn dashed. */
  other?: { wealth: readonly number[]; label: string } | undefined
}

const CHART = { width: 360, height: 132, left: 8, right: 84, top: 12, bottom: 20 } as const
const DAY_MARKS = [0, RACE_DAYS / 3, (RACE_DAYS * 2) / 3, RACE_DAYS]
/** Captions closer than this would lie on each other. */
const LABEL_GAP = 16

/** Wealth day by day through a race. */
export const WealthChart = ({ wealth, label, other }: WealthChartProps) => {
  const top = Math.max(1, ...wealth, ...(other?.wealth ?? []))
  const floor = CHART.height - CHART.bottom
  const x = (day: number) =>
    CHART.left + (day / RACE_DAYS) * (CHART.width - CHART.left - CHART.right)
  const y = (sum: number) => floor - (Math.max(0, sum) / top) * (floor - CHART.top)
  const line = (sums: readonly number[]) =>
    sums.map((sum, day) => `${day ? 'L' : 'M'}${x(day).toFixed(1)} ${y(sum).toFixed(1)}`).join('')
  const end = y(wealth.at(-1) ?? 0)
  const otherEnd = other && y(other.wealth.at(-1) ?? 0)
  const lastDay = wealth.length - 1
  /** A race still under way, or ended early: its caption stands by the end of its line. */
  const isShort = lastDay < RACE_DAYS
  const isAhead = (wealth.at(-1) ?? 0) >= (other?.wealth[lastDay] ?? 0)
  const isClose = !isShort && otherEnd !== undefined && Math.abs(otherEnd - end) < LABEL_GAP
  const shift = !isClose ? 0 : end <= otherEnd ? -LABEL_GAP / 2 : LABEL_GAP / 2
  const caption = { x: CHART.width - CHART.right + 6, fontSize: 13, fontWeight: 700 }
  return (
    <svg
      viewBox={`0 0 ${CHART.width} ${CHART.height}`}
      className="block w-full shrink-0 font-sans short:max-h-28"
      role="img"
      aria-label={`Статки за днями. ${label}: ${formatAmount(wealth.at(-1) ?? 0)}${
        other ? `, ${other.label}: ${formatAmount(other.wealth.at(-1) ?? 0)}` : ''
      }`}
    >
      <path d={`M${CHART.left} ${floor}H${CHART.width - CHART.right}`} stroke="#8a6440" />
      {DAY_MARKS.map((day) => (
        <text
          key={day}
          x={x(day)}
          y={CHART.height - 5}
          fontSize="12"
          fill="#5a4632"
          textAnchor={day ? 'middle' : 'start'}
        >
          {day || 'старт'}
        </text>
      ))}
      {other && (
        <>
          <path d={line(other.wealth)} fill="none" stroke="#b7791f" strokeWidth="2.5" strokeDasharray="6 4" />
          <text {...caption} y={(otherEnd ?? 0) - shift + 4} fill="#8a5a12">
            {other.label}
          </text>
        </>
      )}
      <path d={line(wealth)} fill="none" stroke="#5a3a1c" strokeWidth="3.5" strokeLinejoin="round" />
      {isShort ? (
        <text {...caption} x={x(lastDay)} y={end + (isAhead ? -9 : 18)} textAnchor="middle" fill="#5a3a1c">
          {label}
        </text>
      ) : (
        <text {...caption} y={end + shift + 4} fill="#5a3a1c">
          {label}
        </text>
      )}
    </svg>
  )
}
