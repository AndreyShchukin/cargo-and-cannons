import type { SceneExtra } from './sceneLooks.ts'

const INK = '#2f1e0f'
const STONE = '#d8c39a'
const STONE_DARK = '#b89a68'
const ROOF = '#9a5a32'
const LEAF = '#6b7a3a'

/** A post mill whose sails turn slowly in the wind. */
const Windmill = () => (
  <g>
    <path d="M524 300 L528 246 H540 L544 300 Z" fill={STONE} />
    <path d="M524 248 L534 234 L544 248 Z" fill={ROOF} />
    <g className="port-mill-sails">
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 534 240)`}>
          <path d="M534 240 V204" strokeWidth="1.6" />
          <rect x="535" y="206" width="8" height="30" fill="#efe4c6" strokeWidth="0.7" />
          <path d="M535 214 H543 M535 222 H543 M535 230 H543" strokeWidth="0.4" />
        </g>
      ))}
    </g>
    <circle cx="534" cy="240" r="2" fill={INK} />
  </g>
)

/** A harbour light on its rock at the edge of the bay, its lantern softly pulsing. */
const Lighthouse = () => (
  <g>
    <path d="M950 300 Q970 286 1000 288 V300 Z" fill={STONE_DARK} />
    <path d="M970 296 L974 186 H990 L994 296 Z" fill={STONE} />
    <path d="M971 260 H993 M972 226 H992" strokeWidth="0.8" />
    <rect x="972" y="172" width="20" height="14" fill="#e9d79c" />
    <circle cx="982" cy="179" r="12" fill="#ffe9a8" stroke="none" className="port-lantern" />
    <path d="M970 172 L982 160 L994 172 Z" fill={ROOF} />
  </g>
)

/** A date palm leaning a little, fronds drooping. */
const Palm = ({ x, lean }: { x: number; lean: number }) => {
  const topX = x + lean
  const topY = 246
  return (
    <g>
      <path
        d={`M${x - 3} 386 Q${x + lean * 0.3} 320 ${topX - 2} ${topY} H${topX + 2} Q${x + lean * 0.3 + 6} 320 ${x + 3} 386 Z`}
        fill="#9a7a4a"
      />
      {[-150, -110, -70, -30, 10, 50].map((angle) => (
        <path
          key={angle}
          transform={`rotate(${angle} ${topX} ${topY})`}
          d={`M${topX} ${topY} q16 -8 34 4 q-18 -2 -34 -4 Z`}
          fill={LEAF}
          strokeWidth="0.8"
        />
      ))}
    </g>
  )
}

const Cypress = ({ x, y }: { x: number; y: number }) => (
  <path
    d={`M${x} ${y - 34} Q${x + 7} ${y - 14} ${x + 4} ${y} H${x - 4} Q${x - 7} ${y - 14} ${x} ${y - 34} Z`}
    fill="#5f6b3a"
    strokeWidth="0.8"
  />
)

/** A crenellated castle on the hill above the town. */
const Castle = () => (
  <g fill={STONE} strokeWidth="0.9">
    <path d="M318 236 V210 H470 V236 Z" />
    <path
      d={Array.from({ length: 10 }, (_, i) => `M${322 + i * 15} 210 v-5 h7 v5`).join(' ')}
      fill="none"
    />
    <rect x="300" y="188" width="24" height="48" />
    <rect x="462" y="194" width="22" height="42" />
    <path d="M300 188 v-6 h6 v6 m6 0 v-6 h6 v6 m6 0 v-6 h0" fill="none" />
    <path d="M462 194 v-6 h6 v6 m4 0 v-6 h6 v6" fill="none" />
  </g>
)

/** Vine terraces stepping up the mountainside. */
const Terraces = () => (
  <g fill="none" stroke={LEAF} strokeWidth="1.2" opacity="0.7" clipPath="url(#scene-hill-clip)">
    {[200, 215, 230, 245, 260, 275].map((y, i) => (
      <path key={y} d={`M0 ${y} Q250 ${y - 8 + (i % 2) * 6} 500 ${y} T1000 ${y - 4}`} />
    ))}
  </g>
)

export const SceneExtras = ({ extras }: { extras: readonly SceneExtra[] }) => (
  <g stroke={INK} strokeLinejoin="round" strokeLinecap="round">
    {extras.includes('terraces') && <Terraces />}
    {extras.includes('castle') && <Castle />}
    {extras.includes('cypress') && (
      <>
        <Cypress x={240} y={196} />
        <Cypress x={252} y={200} />
        <Cypress x={600} y={196} />
        <Cypress x={890} y={192} />
      </>
    )}
    {extras.includes('windmill') && <Windmill />}
    {extras.includes('lighthouse') && <Lighthouse />}
  </g>
)

/** Palms stand on the quay itself, in front of the town but behind the buildings' faces. */
export const QuayPalms = () => (
  <g stroke={INK} strokeLinejoin="round" strokeLinecap="round">
    <Palm x={264} lean={6} />
    <Palm x={828} lean={-8} />
  </g>
)

/** Slow clouds and a pair of gulls crossing the sky. */
export const SkyLife = () => (
  <g pointerEvents="none">
    {[
      { y: 60, scale: 1, duration: 140, delay: -30 },
      { y: 100, scale: 0.7, duration: 180, delay: -120 },
      { y: 40, scale: 0.8, duration: 160, delay: -80 },
    ].map(({ y, scale, duration, delay }) => (
      <g
        key={y}
        className="map-cloud"
        style={{ animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
      >
        <g
          transform={`translate(0 ${y}) scale(${scale})`}
          fill="#fbf6e8"
          stroke={INK}
          strokeWidth="0.7"
          opacity="0.75"
        >
          <path d="M0 20 Q4 6 22 10 Q30 -4 52 4 Q70 -2 78 12 Q96 12 94 22 Z" />
        </g>
      </g>
    ))}
    {[
      { y: 120, delay: -6 },
      { y: 150, delay: -9 },
    ].map(({ y, delay }) => (
      <g key={y} className="port-gull" style={{ animationDelay: `${delay}s` }}>
        <path
          d={`M0 ${y} q5 -6 10 0 q5 -6 10 0`}
          fill="none"
          stroke={INK}
          strokeWidth="1.2"
          strokeLinecap="round"
          className="port-gull-wings"
        />
      </g>
    ))}
  </g>
)
