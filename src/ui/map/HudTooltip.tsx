import { toneText } from './tone.ts'
import type { Shown } from './useHudHints.ts'

/** The hint itself: a heading, figures in two columns, and what a press does. */
export const HudTooltip = ({ shown }: { shown: Shown | undefined }) => {
  if (!shown) return null
  const { hint, left, top } = shown
  return (
    <div
      role="tooltip"
      style={{ left, top }}
      className="chart-note pointer-events-none fixed z-30 w-max max-w-72 rounded border border-amber-900/40 bg-[#f4e9cc] px-3 py-2 text-stone-800 shadow-md shadow-black/20"
    >
      <p className="font-serif text-sm font-semibold text-stone-900">{hint.title}</p>
      {hint.rows.length > 0 && (
        <dl className="mt-1 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 font-sans text-xs tabular-nums">
          {hint.rows.map(({ label, value, tone = 'plain' }) => (
            <div key={label} className="contents">
              <dt className="text-stone-600">{label}</dt>
              <dd className={`text-right font-semibold ${toneText(tone)}`}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {hint.note && (
        <p className="mt-1.5 border-t border-amber-900/20 pt-1 font-sans text-xs leading-snug text-stone-600">
          {hint.note}
        </p>
      )}
    </div>
  )
}
