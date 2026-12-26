/** The bow of this drawing points up, a quarter turn from where courses are counted. */
export const BOW_UP = 90

/** One of the king's ships from the masthead's height: her deck, three yards of sail and her lanterns. */
export const ShipFromAbove = ({ isWrecked }: { isWrecked: boolean }) => (
  <g transform={isWrecked ? 'rotate(24) scale(.92)' : undefined}>
    <circle r="34" fill="#ffb050" opacity={isWrecked ? 0.1 : 0.2} />
    <ellipse cy="5" rx="15" ry="36" fill="#0a1218" opacity=".5" />
    <path
      d="M0 -38Q14 -20 13 9Q12 29 8 34H-8Q-12 29 -13 9Q-14 -20 0 -38Z"
      fill="#4e321c"
      stroke="#1c110a"
      strokeWidth="2"
    />
    <path d="M0 -31V31" stroke="#8a6440" strokeWidth="2" />
    {(isWrecked ? [[20, 18]] : [[-13, 22], [4, 26], [20, 18]]).map(([y = 0, half = 0]) => (
      <path
        key={y}
        d={`M${-half} ${y}Q0 ${y - 12} ${half} ${y}Q0 ${y - 4} ${-half} ${y}Z`}
        fill="#d8ccb0"
        stroke="#5a4a34"
      />
    ))}
    {isWrecked && <path d="M-4 -6L24 -22M2 6L-22 -8" stroke="#8a6440" strokeWidth="3" />}
    <circle cy="30" r="3.4" fill="#ffe2a0" />
    <circle cy="-30" r="2.6" fill="#ffe2a0" />
  </g>
)
