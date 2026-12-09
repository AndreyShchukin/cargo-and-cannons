import { darknessAt, glowAt } from '../dayTime.ts'

/** Deep slate of a night sea, and the muted amber of a low sun: the map's own inks. */
const NIGHT = '#17212d'
const LOW_SUN = '#c0702f'

/** At full night the map dims this much, never so far that names cannot be read. */
const NIGHT_DEPTH = 0.5
const GLOW_DEPTH = 0.28

/**
 * The light of the hour over the chart: it dims at night and warms at
 * sunrise and sunset. It lies over the map and under every card and button.
 */
export const DaylightLayer = ({ hour }: { hour: number }) => {
  const darkness = darknessAt(hour)
  const glow = glowAt(hour)
  if (darkness === 0 && glow === 0) return null
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <div
        className="absolute inset-0 mix-blend-multiply"
        style={{ backgroundColor: NIGHT, opacity: darkness * NIGHT_DEPTH }}
      />
      <div
        className="absolute inset-0 mix-blend-soft-light"
        style={{
          background: `linear-gradient(to ${hour < 12 ? 'left' : 'right'}, transparent, ${LOW_SUN})`,
          opacity: glow * GLOW_DEPTH * 2,
        }}
      />
    </div>
  )
}
