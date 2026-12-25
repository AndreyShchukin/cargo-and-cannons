/** What stands behind the goods: the ship's side cut open, the warehouse, the merchant's scales. */

const INK = '#1d0f06'

export const HoldRibs = () => (
  <svg viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="haggle-back">
    <rect width="400" height="420" fill="#4a2c16" />
    <g stroke={INK} strokeWidth="2" opacity=".55">
      {Array.from({ length: 13 }, (_, i) => (
        <path key={i} d={`M0 ${40 + i * 27}Q200 ${56 + i * 27} 400 ${40 + i * 27}`} fill="none" />
      ))}
    </g>
    <path d="M0 0H400V34H0Z" fill="#7a4a22" stroke={INK} strokeWidth="2.4" />
    <path d="M0 14H400" stroke={INK} strokeWidth="1.4" opacity=".6" />
    <g fill="#6e4320" stroke={INK} strokeWidth="2">
      {[24, 112, 200, 288, 376].map((x) => (
        <path key={x} d={`M${x - 11} 34H${x + 11}L${x + 8 - (x - 200) * 0.12} 372H${x - 8 - (x - 200) * 0.12}Z`} />
      ))}
    </g>
    <g fill="none" stroke="#8d5829" strokeWidth="2.4" opacity=".6">
      {[24, 112, 200, 288, 376].map((x) => (
        <path key={x} d={`M${x - 7} 40L${x - 5 - (x - 200) * 0.12} 368`} />
      ))}
    </g>
    <path d="M0 366Q200 380 400 366V420H0Z" fill="#8a5a30" stroke={INK} strokeWidth="2.4" />
    <path d="M0 392Q200 404 400 392" fill="none" stroke={INK} strokeWidth="1.4" opacity=".6" />
    <path d="M156 34V62" stroke={INK} strokeWidth="2" />
    <circle cx="156" cy="74" r="52" fill="#ffc766" opacity=".13" />
    <path d="M148 62H164L167 84H145Z" fill="#f2c566" stroke={INK} strokeWidth="2.4" />
  </svg>
)

export const StoreShelves = () => (
  <svg viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="haggle-back">
    <rect width="400" height="420" fill="#a58a62" />
    <g stroke="#5b452c" strokeWidth="1.4" opacity=".5">
      {Array.from({ length: 14 }, (_, i) => (
        <path key={i} d={`M0 ${i * 28}H400${Array.from({ length: 8 }, (_, j) => `M${j * 56 + (i % 2) * 28} ${i * 28}v28`).join('')}`} fill="none" />
      ))}
    </g>
    <path d="M130 366V190A70 70 0 0 1 270 190V366Z" fill="#5a3a1c" stroke={INK} strokeWidth="3" />
    <path d="M200 122V366M165 134V366M235 134V366" stroke={INK} strokeWidth="1.6" opacity=".6" />
    <path d="M0 0H400V26H0Z" fill="#6e4320" stroke={INK} strokeWidth="2.4" />
    <path d="M52 26V366M348 26V366" stroke={INK} strokeWidth="19" />
    <path d="M52 26V366M348 26V366" stroke="#7a4a22" strokeWidth="15" />
    <path d="M52 66L92 26M348 66L308 26" stroke="#7a4a22" strokeWidth="11" />
    <path d="M0 366H400V420H0Z" fill="#8f7a58" stroke={INK} strokeWidth="2.4" />
    <path d="M0 392H400M70 366L40 420M200 366V420M330 366L360 420" stroke={INK} strokeWidth="1.2" opacity=".5" />
  </svg>
)

/** The merchant's scales behind the table: they lean to whoever gets the goods. */
export const Scales = ({ tilt }: { tilt: number }) => {
  const pan = (x: number) => (
    <g key={x} className="scales-pan" style={{ transformOrigin: `${x}px 40px`, transform: `rotate(${tilt * -7}deg)` }}>
      <path d={`M${x} 40L${x - 30} 118M${x} 40L${x + 30} 118`} stroke="#6b4a14" strokeWidth="1.6" />
      <path d={`M${x - 36} 118H${x + 36}Q${x + 26} 138 ${x} 138Q${x - 26} 138 ${x - 36} 118Z`} fill="#c99a3b" stroke={INK} strokeWidth="2" />
    </g>
  )
  return (
    <svg viewBox="0 0 280 210" aria-hidden="true" className="haggle-scales">
      <path d="M134 30H146L150 194H130Z" fill="#a87a2c" stroke={INK} strokeWidth="2" />
      <path d="M104 210Q106 192 140 190Q174 192 176 210Z" fill="#a87a2c" stroke={INK} strokeWidth="2" />
      <g className="scales-beam" style={{ transformOrigin: '140px 40px', transform: `rotate(${tilt * 7}deg)` }}>
        <path d="M44 38Q90 26 140 34Q190 26 236 38L236 43Q190 36 140 46Q90 36 44 43Z" fill="#d9ab4c" stroke={INK} strokeWidth="2" />
        {[44, 236].map(pan)}
      </g>
      <circle cx="140" cy="38" r="9" fill="#e8c66e" stroke={INK} strokeWidth="2" />
      <path d="M140 6L147 24H133Z" fill="#d9ab4c" stroke={INK} strokeWidth="2" />
    </svg>
  )
}
