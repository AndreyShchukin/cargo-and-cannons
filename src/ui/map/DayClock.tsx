import { clockText, phaseOf, type DayPhase } from '../dayTime.ts'

const INK = 'var(--clock-ink, #5a3c20)'
const SUN = 'var(--clock-sun, #b7791f)'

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
          {(phase === 'day' ? [0, 45, 90, 135, 180, 225, 270, 315] : [0, 45, 315]).map((angle) => (
            <path key={angle} d="M0 -6.5 V-8.8" transform={`rotate(${angle})`} />
          ))}
        </g>
        {phase === 'day' ? (
          <circle r="4.5" fill={SUN} />
        ) : (
          <path d="M-4.5 1.5 A4.75 4.75 0 1 1 4.5 1.5 Z" fill={SUN} />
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
      <span className="font-sans text-sm font-semibold text-inherit tabular-nums">
        {clockText(hour)}
      </span>
    </span>
  )
}
