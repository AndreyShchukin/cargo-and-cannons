import { Figure } from '../people/Person.tsx'
import { ENRIQUE_LOOK } from './islandLooks.ts'

/** Don Enrique at a small table of his own, in the middle of the tavern hall. */
export const EnriqueFigure = () => (
  <span aria-hidden="true" className="absolute inset-0 overflow-hidden">
    <Figure look={ENRIQUE_LOOK} className="absolute top-9 left-1/2 w-36 -translate-x-1/2" />
    <svg viewBox="0 0 236 110" className="absolute inset-x-0 bottom-0 w-full">
      <path d="M96 40H140L150 110H86Z" fill="#3a2414" />
      <ellipse cx="118" cy="38" rx="108" ry="28" fill="#4a2f1a" />
      <ellipse cx="118" cy="32" rx="108" ry="27" fill="#8a5c34" stroke="#3a2414" strokeWidth="2" />
      <path d="M70 22L150 16L164 42L58 46Z" fill="#e6d3a2" stroke="#8a6a3c" strokeWidth="1.5" />
      <circle cx="112" cy="31" r="8" fill="none" stroke="#8a3a28" strokeWidth="2" />
      <path d="M150 24L120 29M146 38L120 33" stroke="#8a3a28" strokeWidth="1.5" />
      <path d="M184 6H200L197 24Q192 29 187 24Z" fill="#7a2c24" />
      <path d="M192 27V38M184 39H200" stroke="#d8d4c4" strokeWidth="2.5" />
    </svg>
  </span>
)
