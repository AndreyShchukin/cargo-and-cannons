import { useId, type CSSProperties } from 'react'
import type { Tier } from '../../data/achievements.ts'
import type { SkillId } from '../../data/skills.ts'
import { SkillIcon } from '../map/SkillIcons.tsx'

type Wax = { light: string; base: string; dark: string; line: string; ink: string; paper: string; accent: string }

/** Coloured sealing wax of each tier, in the chart's muted inks. */
const WAX: Record<Tier, Wax> = {
  copper: { light: '#c98058', base: '#a35633', dark: '#6f3519', line: '#e3a785', ink: '#fbe6d2', paper: '#8a4526', accent: '#e9b893' },
  bronze: { light: '#a58a4c', base: '#7d6430', dark: '#4d3b18', line: '#cdb678', ink: '#f8edcb', paper: '#665024', accent: '#dcc583' },
  silver: { light: '#c3c5bf', base: '#92968f', dark: '#5b5f5a', line: '#e6e7e0', ink: '#fdfdf6', paper: '#777b74', accent: '#e2e3da' },
  gold: { light: '#f0cd7c', base: '#c8942f', dark: '#80560f', line: '#fbe6ae', ink: '#3f2708', paper: '#e6bd62', accent: '#fae3a4' },
  legend: { light: '#8d3b41', base: '#5f1f2a', dark: '#330d15', line: '#d9a441', ink: '#f7d98f', paper: '#7a2d37', accent: '#e9b866' },
}

/** The wavy edge wax takes when a stamp is pressed into it. */
const BLOB = (() => {
  const points = Array.from({ length: 72 }, (_, i) => {
    const turn = (i / 72) * Math.PI * 2
    const r = 30 + 1.5 * Math.sin(turn * 9) + 1.1 * Math.sin(turn * 5 + 1)
    return `${(r * Math.cos(turn)).toFixed(1)} ${(r * Math.sin(turn)).toFixed(1)}`
  })
  return `M${points.join('L')}Z`
})()

const RAYS = Array.from({ length: 16 }, (_, i) => i * 22.5)

type AchievementSealProps = {
  tier: Tier
  /** What is pressed into the wax; none while it is a secret. */
  emblem?: SkillId | undefined
  /** Earned: wax. Not yet: only the place marked for it on the parchment. */
  isEarned: boolean
  size: number
}

export const AchievementSeal = ({ tier, emblem, isEarned, size }: AchievementSealProps) => {
  const id = useId()
  const wax = WAX[tier]
  const colours = isEarned
    ? { color: wax.ink, '--skill-paper': wax.paper, '--skill-gold': wax.accent, '--skill-brick': wax.paper }
    : { color: '#8b7657', '--skill-paper': '#f1e6c8', '--skill-gold': '#ddcda3', '--skill-brick': '#cdb993' }
  return (
    <svg
      width={size}
      height={size}
      viewBox="-40 -40 80 80"
      aria-hidden="true"
      className={`shrink-0 ${isEarned ? 'drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]' : ''}`}
    >
      <radialGradient id={id} cx="35%" cy="28%" r="80%">
        <stop offset="0" stopColor={wax.light} />
        <stop offset=".5" stopColor={wax.base} />
        <stop offset="1" stopColor={wax.dark} />
      </radialGradient>
      {tier === 'legend' &&
        RAYS.map((turn) => (
          <path
            key={turn}
            d="M-3.4 -29 L0 -39 L3.4 -29 Z"
            transform={`rotate(${turn})`}
            fill={isEarned ? '#d9a441' : 'none'}
            stroke={isEarned ? '#80560f' : '#b39a6d'}
            strokeWidth="0.8"
          />
        ))}
      {isEarned ? (
        <>
          <path d={BLOB} fill={`url(#${id})`} stroke={wax.dark} strokeWidth="1.2" />
          <circle r="22.5" fill={wax.base} stroke={wax.dark} strokeWidth="1.8" />
          <circle r="20.4" fill="none" stroke={wax.line} strokeWidth="1" strokeDasharray="1 2.4" />
          <path d="M-24.5 -9 A26 26 0 0 1 2 -26" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".45" />
        </>
      ) : (
        <>
          <circle r="27.5" fill="#f1e6c8" stroke={wax.base} strokeWidth="2" strokeDasharray="4 3.2" />
          <circle r="22" fill="none" stroke="#b39a6d" strokeWidth="0.8" />
        </>
      )}
      {emblem ? (
        <g transform="scale(1.45)" style={colours as CSSProperties}>
          <SkillIcon skill={emblem} bare />
        </g>
      ) : (
        <text y="9" textAnchor="middle" fontSize="26" fontWeight="700" fill={colours.color}>
          ?
        </text>
      )}
    </svg>
  )
}
