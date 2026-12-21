import { useId, type CSSProperties } from 'react'
import { SKILLS, type SkillId } from '../../data/skills.ts'
import { SkillIcon } from './SkillIcons.tsx'
import type { SkillState } from './skillTree.ts'

/** Colours of a medal in each state: brass when learnt, light parchment when it waits, dull when shut. */
/** Learnt in full: brass. Open to learn: lit, with a «+». Reached, no free point: plain. Shut: dull and padlocked. */
const LOOK: Record<
  SkillState,
  {
    rim: string
    rimLine: string
    bead: string
    face: string
    faceLine: string
    ink: string
    paper: string
    gold: string
    brick: string
    name: string
    nameWeight: number
  }
> = {
  learnt: {
    rim: 'brass',
    rimLine: '#4a2d10',
    bead: '#5a3a1c',
    face: 'walnut',
    faceLine: '#2a170a',
    ink: '#f3d79b',
    paper: '#7a4a22',
    gold: '#e9b866',
    brick: '#c0603a',
    name: '#5a3a1c',
    nameWeight: 700,
  },
  open: {
    rim: '#6e4823',
    rimLine: '#3a2412',
    bead: '#e9b866',
    face: '#fbf5e4',
    faceLine: '#8a5a2e',
    ink: '#3a2412',
    paper: '#efe1bd',
    gold: '#d9a441',
    brick: '#8a3a1e',
    name: '#1c1917',
    nameWeight: 600,
  },
  ready: {
    rim: '#6e4823',
    rimLine: '#3a2412',
    bead: '#b7791f',
    face: '#fbf5e4',
    faceLine: '#8a5a2e',
    ink: '#3a2412',
    paper: '#efe1bd',
    gold: '#d9a441',
    brick: '#8a3a1e',
    name: '#1c1917',
    nameWeight: 600,
  },
  locked: {
    rim: '#4a3b2c',
    rimLine: '#24170c',
    bead: '#2e241a',
    face: '#8f7f66',
    faceLine: '#5a4a38',
    ink: '#3e3226',
    paper: '#a8987a',
    gold: '#a8987a',
    brick: '#7a5e4a',
    name: '#57534e',
    nameWeight: 400,
  },
}

const STATE_WORDS: Record<SkillState, string> = {
  learnt: 'вивчено',
  open: 'можна вивчити',
  ready: 'відкрито, бракує очок',
  locked: 'закрито',
}

type SkillMedalProps = {
  skill: SkillId
  state: SkillState
  /** Medal diameter in pixels. */
  size: number
  isSelected?: boolean
  /** Ranks learnt and in all, shown on the rim for a skill of several ranks. */
  rank?: { now: number; of: number }
  /** Caption under the medal; leave out for a bare medal. */
  name?: { width: number; size: number; line: number }
  onPick?: () => void
}

/**
 * A skill as a brass seal: learnt ones shine and carry a tick, one open to
 * learn glows and carries a «+», a shut one is dull and padlocked. Its ranks
 * sit on a pill under the seal, clear of the corner marks.
 */
export const SkillMedal = ({
  skill,
  state,
  size,
  isSelected = false,
  rank,
  name,
  onPick,
}: SkillMedalProps) => {
  const id = useId()
  const look = LOOK[state]
  const brass = `${id}-brass`
  const glow = `${id}-glow`
  const walnut = `${id}-walnut`
  const clip = `${id}-clip`
  const paint = (colour: string) =>
    colour === 'brass' ? `url(#${brass})` : colour === 'walnut' ? `url(#${walnut})` : colour
  const inks = {
    color: look.ink,
    '--skill-paper': look.paper,
    '--skill-gold': look.gold,
    '--skill-brick': look.brick,
  } as CSSProperties
  const medal = (
    <svg
      className="skill-medal block overflow-visible"
      width={size}
      height={size}
      viewBox="-32 -32 64 64"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={brass} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dea0" />
          <stop offset=".45" stopColor="#d9a441" />
          <stop offset="1" stopColor="#7a5a32" />
        </linearGradient>
        <radialGradient id={glow}>
          <stop offset=".55" stopColor="#ffd27a" stopOpacity=".6" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={walnut} cx=".35" cy=".3" r=".85">
          <stop offset="0" stopColor="#7a4a22" />
          <stop offset="1" stopColor="#2f1d0e" />
        </radialGradient>
        <clipPath id={clip}>
          <circle r="27" />
        </clipPath>
      </defs>
      {state === 'learnt' && <circle r="32" fill={`url(#${glow})`} />}
      {state === 'open' && (
        <circle className="skill-halo" r="29.5" fill="none" stroke="#f2b46a" strokeWidth="3" />
      )}
      {state === 'open' && (
        <circle
          className="skill-spin"
          r="30"
          fill="none"
          stroke="#b7791f"
          strokeWidth="1.4"
          strokeDasharray="3 5"
        />
      )}
      {isSelected && <circle r="30.5" fill="none" stroke="#9a3412" strokeWidth="2.6" />}
      <circle r="27" fill={paint(look.rim)} stroke={look.rimLine} strokeWidth="1.5" />
      <circle r="24" fill="none" stroke={look.bead} strokeWidth="1.3" strokeDasharray="1 2.4" />
      <circle r="21.5" fill={paint(look.face)} stroke={look.faceLine} strokeWidth="1" />
      <g transform="scale(1.55)" style={inks}>
        <SkillIcon skill={skill} bare />
      </g>
      {state === 'learnt' && (
        <g clipPath={`url(#${clip})`}>
          <rect className="skill-glint" x="-44" y="-34" width="12" height="68" fill="#fff8e0" opacity=".4" />
        </g>
      )}
      {state === 'learnt' && (
        <g transform="translate(19 19)">
          <circle r="7.5" fill="#4f6b2a" stroke="#f3d79b" strokeWidth="1.5" />
          <path
            d="M-3.2 0.2 L-0.8 2.6 L3.4 -2.4"
            fill="none"
            stroke="#fbf5e4"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
      {state === 'open' && (
        <g transform="translate(19 -19)" className="skill-plus">
          <circle r="7.5" fill="#5a3a1c" stroke="#f2c45a" strokeWidth="1.5" />
          <path d="M-3.4 0 H3.4 M0 -3.4 V3.4" stroke="#fef3c6" strokeWidth="1.9" strokeLinecap="round" />
        </g>
      )}
      {rank && rank.of > 1 && state !== 'locked' && (
        <g transform="translate(0 27)" className="skill-rank">
          <rect
            x="-11"
            y="-7"
            width="22"
            height="14"
            rx="7"
            fill={rank.now > 0 ? '#5a3a1c' : '#efe1bd'}
            stroke={rank.now > 0 ? '#f3d79b' : '#8a5a2e'}
            strokeWidth="1.2"
          />
          <text
            y="3.6"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fill={rank.now > 0 ? '#fef3c6' : '#5a3a1c'}
          >
            {rank.now}/{rank.of}
          </text>
        </g>
      )}
      {state === 'locked' && (
        <g transform="translate(19 19)">
          <circle r="8" fill="#3a2a1c" stroke="#a8987a" strokeWidth="1.2" />
          <path d="M-2.4 -0.8 V-2.8 a2.4 2.4 0 0 1 4.8 0 V-0.8" fill="none" stroke="#d9c9a5" strokeWidth="1.4" />
          <rect x="-3.6" y="-1" width="7.2" height="5.4" rx="1" fill="#d9c9a5" />
        </g>
      )}
    </svg>
  )
  if (!onPick)
    return <span className={`skill-node skill-${state} inline-flex justify-center`}>{medal}</span>
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        onPick()
      }}
      aria-label={`${SKILLS[skill].name}${rank && rank.of > 1 ? `, ранг ${rank.now} з ${rank.of}` : ''}: ${STATE_WORDS[state]}`}
      aria-pressed={isSelected}
      className={`skill-node skill-${state} flex cursor-pointer flex-col items-center gap-1 rounded-lg border-0 bg-transparent p-0 font-serif focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#9a3412]`}
      style={name ? { width: name.width } : undefined}
    >
      {medal}
      {name && (
        <span
          className="rounded-[3px] bg-[#f4e9cc] px-1 text-center text-balance"
          style={{
            maxWidth: name.width,
            fontSize: name.size,
            lineHeight: `${name.line}px`,
            fontWeight: look.nameWeight,
            color: look.name,
          }}
        >
          {SKILLS[skill].name}
        </span>
      )}
    </button>
  )
}
