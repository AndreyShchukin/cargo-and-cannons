/** How many carved panels the counter's front has. */
const PANELS = 7
const PANEL_WIDTH = 1112 / PANELS

/** The counter between the keeper and his guests, with what stands on it. */
export const BarCounter = () => (
  <svg
    viewBox="0 -110 1112 262"
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
    className="bar-counter pointer-events-none absolute inset-x-0 bottom-0 w-full"
  >
    <defs>
      <linearGradient id="bar-wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7a4b2a" />
        <stop offset="1" stopColor="#2e180c" />
      </linearGradient>
      <radialGradient id="bar-glow">
        <stop offset="0" stopColor="#ffd98a" stopOpacity=".7" />
        <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
      </radialGradient>
    </defs>
    <path d="M0 26H1112V152H0Z" fill="url(#bar-wood)" />
    {Array.from({ length: PANELS }, (_, i) => (
      <g key={i} transform={`translate(${i * PANEL_WIDTH} 0)`}>
        <path
          d={`M14 58H${PANEL_WIDTH - 14}V138H14Z`}
          fill="#4a2a14"
          stroke="#1e0f06"
          strokeWidth="3"
        />
        <path d={`M14 58H${PANEL_WIDTH - 14}`} stroke="#a87848" strokeWidth="2" />
      </g>
    ))}
    <path d="M0 -6H1112V30H0Z" fill="#9a6a3e" />
    <path d="M0 -6H1112V2H0Z" fill="#c99a62" />
    <path d="M0 24H1112V32H0Z" fill="#3a2010" />
    <path d="M40 12H445M556 17H1052" stroke="#5a3a1c" strokeWidth="1.6" opacity=".6" />
    <Jug x={438} />
    <Mug x={640} />
    <Mug x={1070} />
    <Candle x={60} />
  </svg>
)

const Mug = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 8)`}>
    <path d="M-15 -42H15L13 0H-13Z" fill="#b98a52" stroke="#2e180a" strokeWidth="2" />
    <path d="M-15 -34H15M-14 -10H14" stroke="#5a3a1c" strokeWidth="3" />
    <path d="M15 -34C31 -34 31 -10 14 -10" fill="none" stroke="#5a3a1c" strokeWidth="5" />
    <path d="M-16 -42Q-10 -52 -2 -46Q6 -54 16 -42Z" fill="#f0e4c4" />
  </g>
)

const Jug = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 8)`}>
    <path
      d="M-12 -86H12L9 -66C30 -52 28 -14 16 0H-16C-28 -14 -30 -52 -9 -66Z"
      fill="#a4532c"
      stroke="#2e180a"
      strokeWidth="2"
    />
    <path d="M6 -64C22 -50 20 -14 11 -1H16C28 -14 30 -52 9 -66Z" fill="#6b2f18" />
    <path d="M11 -80C34 -80 34 -44 22 -40" fill="none" stroke="#7a3a1e" strokeWidth="6" />
  </g>
)

const Candle = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 8)`}>
    <circle cx="0" cy="-60" r="66" fill="url(#bar-glow)" />
    <path d="M-7 -44H7V-4H-7Z" fill="#efe2c0" />
    <path className="hire-flame" d="M0 -44Q-8 -56 0 -72Q8 -56 0 -44Z" fill="#ffd272" />
    <ellipse cy="-3" rx="22" ry="6" fill="#c0924a" />
  </g>
)
