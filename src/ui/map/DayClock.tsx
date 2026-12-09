import { clockText, phaseOf, type DayPhase } from '../dayTime.ts'

const INK = '#5a3c20'
const SUN = '#b7791f'

const PHASE_NAME = {
  night: 'ніч',
  dawn: 'світанок',
  day: 'день',
  dusk: 'захід сонця',
} as const satisfies Record<DayPhase, string>

/** A sun, a sun on the horizon, or a crescent moon, inked like the chart. */
const PhaseIcon = ({ phase }: { phase: DayPhase }) => (
  <svg viewBox="-10 -10 20 20" className="h-5 w-5" aria-hidden="true">
    {phase === 'night' ? (
      <path d="M2 -7 A7 7 0 1 0 6 4 A5.5 5.5 0 1 1 2 -7 Z" fill="#e9dcbc" stroke={INK} />
    ) : (
      <g stroke={INK} strokeWidth="1" strokeLinecap="round">
        <g strokeWidth="1.2">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <path key={angle} d="M0 -6.5 V-8.8" transform={`rotate(${angle})`} />
          ))}
        </g>
        <circle r="4.5" fill={SUN} />
        {phase !== 'day' && (
          <rect x="-10" y="1.5" width="20" height="9" fill="#f4e9cc" stroke="none" />
        )}
        {phase !== 'day' && <path d="M-9 1.5 H9" strokeWidth="1.3" />}
      </g>
    )}
  </svg>
)

/** The hour on a 24-hour clock, with the sun or moon beside it. */
export const DayClock = ({ hour }: { hour: number }) => {
  const phase = phaseOf(hour)
  return (
    <span
      className="flex items-center gap-1 self-center"
      title={PHASE_NAME[phase]}
      aria-label={`${clockText(hour)}, ${PHASE_NAME[phase]}`}
    >
      <PhaseIcon phase={phase} />
      <span className="font-sans text-sm font-semibold text-stone-700 tabular-nums">
        {clockText(hour)}
      </span>
    </span>
  )
}
