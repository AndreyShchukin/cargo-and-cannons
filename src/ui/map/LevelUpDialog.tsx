import { SHIP_TYPE_IDS, SHIP_TYPES } from '../../data/ships.ts'
import { SHIP_LEVEL } from '../../data/titles.ts'
import { titleOf } from '../../engine/titles.ts'
import { useEffect, useId } from 'react'
import { MAX_LEVEL, type SkillId } from '../../data/skills.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount } from '../format.ts'
import { SkillMedal } from './SkillMedal.tsx'
import { gainedPointsText, levelProgressOf, openSkills, skillStateOf } from './skillTree.ts'

type LevelUpDialogProps = {
  game: GameState
  /** Levels gained since the card last showed; one point comes with each. */
  levelsGained: number
  /** Opens the skill window, on the skill tapped here if any. */
  onOpenSkills: (skill?: SkillId) => void
  onClose: () => void
}

/** Where the sparks rise from, as a share of the window: they drift up around the seal. */
const SPARKS = [
  { left: 37, top: 33, delay: 0 },
  { left: 41, top: 42, delay: 1.1 },
  { left: 45, top: 36, delay: 2.3 },
  { left: 55, top: 39, delay: 0.6 },
  { left: 59, top: 35, delay: 1.8 },
  { left: 64, top: 42, delay: 3 },
  { left: 34, top: 25, delay: 2.7 },
  { left: 66, top: 26, delay: 1.4 },
  { left: 48, top: 44, delay: 3.5 },
  { left: 52, top: 46, delay: 0.3 },
]

/** The rank reached between two levels, if one was, and the ships it opens. */
const promotionOf = (from: number, to: number) => {
  const title = titleOf(to)
  if (titleOf(from).level === title.level) return undefined
  const ships = SHIP_TYPE_IDS.filter((type) => SHIP_LEVEL[type] === title.level).map((type) =>
    SHIP_TYPES[type].name.toLowerCase(),
  )
  return { name: title.name, ships }
}

/**
 * A new level, celebrated: the number pressed in wax inside a laurel wreath,
 * the point it brings and the skills that can now be learnt. The sea clock
 * waits while it is open.
 */
export const LevelUpDialog = ({ game, levelsGained, onOpenSkills, onClose }: LevelUpDialogProps) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const progress = levelProgressOf(game.career)
  const promotion = promotionOf(progress.level - levelsGained, progress.level)
  const open = openSkills(game.career).slice(0, 6)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-up-title"
      className="fixed inset-0 z-40 overflow-hidden bg-[radial-gradient(circle_at_50%_32%,#4a2d14_0%,#24160b_45%,#0b0704_100%)] font-serif text-[#f3e2bb]"
    >
      <div
        aria-hidden="true"
        className="level-rays pointer-events-none absolute top-[-35vmin] left-1/2 -ml-[60vmin] h-[120vmin] w-[120vmin] rounded-full bg-[repeating-conic-gradient(from_0deg,rgba(255,214,140,0.2)_0deg_5deg,rgba(255,214,140,0)_5deg_15deg)] [mask-image:radial-gradient(circle,#000_0%,#000_18%,transparent_62%)]"
      />
      {SPARKS.map((spark) => (
        <span
          key={`${spark.left}-${spark.top}`}
          aria-hidden="true"
          className="level-spark"
          style={{ left: `${spark.left}%`, top: `${spark.top}%`, animationDelay: `${spark.delay}s` }}
        />
      ))}
      <div className="relative flex h-full flex-col items-center justify-[safe_center] gap-[min(1.5vh,12px)] overflow-y-auto safe-p-3">
        <LaurelSeal level={progress.level} />
        <div className="relative flex h-[clamp(40px,9vh,70px)] w-[min(460px,92vw)] shrink-0 items-center justify-center">
          <Ribbon />
          <h1
            id="level-up-title"
            className="relative m-0 pb-1 text-center text-[clamp(22px,4vh,28px)] font-bold tracking-[0.03em] text-[#fef3c6] [text-shadow:0_2px_0_#2a170a]"
          >
            Новий рівень
          </h1>
        </div>
        <p className="m-0 shrink-0 text-center text-[clamp(15px,2.6vh,18px)] leading-6 text-[#f3e2bb] italic">
          {progress.title} {game.captain.name} тепер на {progress.level} рівні з {MAX_LEVEL}
        </p>
        {promotion && (
          <p className="m-0 max-w-[600px] shrink-0 rounded border border-[#f2c45a]/50 bg-[#2a170a]/60 px-4 py-2 text-center text-[clamp(14px,2.4vh,17px)] leading-6 text-[#fef3c6]">
            <span className="font-bold text-[#f2c45a]">Нове звання: {promotion.name}.</span>{' '}
            {promotion.ships.length > 0 &&
              `Тепер верфі довірять тобі: ${promotion.ships.join(', ')}.`}
          </p>
        )}
        <div className="box-border flex w-full max-w-[600px] shrink-0 flex-col gap-3 rounded-md border-4 border-double border-[#7b3306]/70 bg-[#f4e9cc] px-[22px] py-[min(2.4vh,18px)] text-stone-800 shadow-[0_20px_25px_-5px_rgba(0,0,0,0.5)]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2.5 rounded border border-[#2a170a] bg-[#5a3a1c] px-3.5 py-2 text-[#fef3c6]">
              <span className="skill-star text-2xl leading-6 text-[#f2c45a]">★</span>
              <span className="text-lg leading-[22px] font-bold whitespace-nowrap">
                {gainedPointsText(levelsGained)}
              </span>
            </div>
            <div className="flex min-w-[180px] flex-1 flex-col gap-[5px]">
              <div className="h-2.5 overflow-hidden rounded-full border border-[#7b3306]/40 bg-[#efe1bd]">
                <div
                  className="h-full bg-gradient-to-b from-[#a8763d] to-[#7a5a32]"
                  style={{ width: `${Math.round(progress.share * 100)}%` }}
                />
              </div>
              <span className="font-sans text-xs leading-4 text-stone-600 tabular-nums">
                {progress.isTop
                  ? 'Найвищий рівень'
                  : `${formatAmount(progress.xp)} / ${formatAmount(progress.next)} досвіду до ${progress.level + 1} рівня`}
              </span>
            </div>
          </div>
          {open.length > 0 && (
            <>
              <div className="h-px bg-[#7b3306]/40 [@media(max-height:500px)]:hidden" />
              <span className="font-sans text-[10.4px] tracking-[0.1em] text-stone-600 [@media(max-height:500px)]:hidden">
                ТЕПЕР МОЖНА ВИВЧИТИ
              </span>
              <div className="flex flex-wrap justify-around gap-y-2">
                {open.map((skill) => (
                  <SkillMedal
                    key={skill}
                    skill={skill}
                    state={skillStateOf(game.career, skill)}
                    size={52}
                    name={{ width: 96, size: 12, line: 14 }}
                    onPick={() => onOpenSkills(skill)}
                  />
                ))}
              </div>
            </>
          )}
          <div className="mt-1 flex gap-3">
            <button
              type="button"
              onClick={() => onOpenSkills()}
              className="flex min-h-11 flex-1 items-center justify-center rounded border border-[#2a170a] bg-[#5a3a1c] px-4 py-2 text-base font-semibold whitespace-nowrap text-[#fef3c6] shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-[background-color,transform] hover:bg-[#6e4823] active:scale-[0.97]"
            >
              Відкрити навички
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded border border-[#7b3306]/50 bg-[#efe1bd] px-[22px] py-2 text-base whitespace-nowrap text-stone-800 shadow-[0_1px_3px_rgba(0,0,0,0.15)] hover:bg-[#f7ecd0]"
            >
              Пізніше
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Leaves of the wreath: eight up each side of the seal, as [x, y, angle]. */
const LEAVES: [number, number, number][] = [
  [85.7, 200.8, -195],
  [63.0, 191.4, -180],
  [43.5, 176.5, -165],
  [28.6, 157.0, -150],
  [19.2, 134.3, -135],
  [16.0, 110.0, -120],
  [19.2, 85.7, -105],
  [28.6, 63.0, -90],
  [134.3, 200.8, -345],
  [157.0, 191.4, -360],
  [176.5, 176.5, -375],
  [191.4, 157.0, -390],
  [200.8, 134.3, -405],
  [204.0, 110.0, -420],
  [200.8, 85.7, -435],
  [191.4, 63.0, -450],
]

const LaurelSeal = ({ level }: { level: number }) => {
  const id = useId()
  return (
    <svg
      className="level-stamp h-[clamp(64px,calc(100dvh-330px),220px)] w-[clamp(64px,calc(100dvh-330px),220px)] shrink-0 drop-shadow-[0_8px_10px_rgba(0,0,0,0.6)]"
      viewBox="0 0 220 220"
      role="img"
      aria-label={`Рівень ${level}`}
    >
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset=".4" stopColor="#ffcf7a" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffcf7a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-wax`} cx=".38" cy=".32" r=".8">
          <stop offset="0" stopColor="#c0461c" />
          <stop offset=".6" stopColor="#9a3412" />
          <stop offset="1" stopColor="#6e2a0e" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbe7b0" />
          <stop offset=".55" stopColor="#e9b866" />
          <stop offset="1" stopColor="#a8763d" />
        </linearGradient>
      </defs>
      <circle cx="110" cy="110" r="108" fill={`url(#${id}-glow)`} />
      <g fill="#6b7f3a" stroke="#3b5220" strokeWidth="1">
        {LEAVES.map(([x, y, angle]) => (
          <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="11" ry="4.4" transform={`rotate(${angle} ${x} ${y})`} />
        ))}
      </g>
      <circle
        cx="110"
        cy="110"
        r="72"
        fill={`url(#${id}-wax)`}
        stroke="#9a3412"
        strokeWidth="10"
        strokeDasharray="6 5"
        strokeLinecap="round"
      />
      <circle cx="110" cy="110" r="60" fill="none" stroke="#5a1e10" strokeWidth="2.5" />
      <circle cx="110" cy="110" r="54" fill="none" stroke="#e08a5a" strokeWidth="1" strokeDasharray="1.5 3" opacity=".8" />
      <path d="M66 88 A50 50 0 0 1 116 60" fill="none" stroke="#f0a070" strokeWidth="3" opacity=".5" />
      <text
        x="110"
        y="134"
        textAnchor="middle"
        fontFamily="Georgia, serif"
        fontSize="66"
        fontWeight="700"
        fill={`url(#${id}-gold)`}
        stroke="#4a1e0e"
        strokeWidth="2"
        paintOrder="stroke"
      >
        {level}
      </text>
    </svg>
  )
}

/** A walnut ribbon with forked tails for the title. */
const Ribbon = () => (
  <svg
    className="absolute inset-0 h-full w-full drop-shadow-[0_4px_5px_rgba(0,0,0,0.5)]"
    viewBox="0 0 460 70"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path d="M0 22 H44 V62 H0 L14 42 Z" fill="#3a2412" />
    <path d="M460 22 H416 V62 H460 L446 42 Z" fill="#3a2412" />
    <path d="M44 62 L60 52 V58 Z M416 62 L400 52 V58 Z" fill="#1f130a" />
    <path d="M30 10 H430 V52 H30 Z" fill="#5a3a1c" stroke="#b7791f" strokeWidth="2" />
    <path d="M38 16 H422 M38 46 H422" stroke="#d9a441" strokeWidth="1" strokeDasharray="2 4" opacity=".7" />
  </svg>
)
