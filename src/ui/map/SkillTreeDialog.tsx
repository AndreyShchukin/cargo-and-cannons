import { useEffect, useState } from 'react'
import {
  BRANCH_IDS,
  BRANCHES,
  MAX_LEVEL,
  SKILL_IDS,
  SKILLS,
  type BranchId,
  type SkillId,
} from '../../data/skills.ts'
import {
  freePoints,
  hasSkill,
  isOpenToLearn,
  levelOf,
  xpForLevel,
  type Career,
} from '../../engine/career.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount } from '../format.ts'
import { PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { SkillIcon } from './SkillIcons.tsx'

type SkillTreeDialogProps = {
  game: GameState
  onLearn: (skill: SkillId) => void
  onClose: () => void
}

/** Rows in every branch's tree, from the first skill down to the crowning one. */
const ROWS = 6

const BRANCH_SKILLS = Object.fromEntries(
  BRANCH_IDS.map((branch) => [
    branch,
    SKILL_IDS.filter((skill) => SKILLS[skill].branch === branch),
  ]),
) as Record<BranchId, SkillId[]>

type SkillState = 'learnt' | 'open' | 'locked'

const stateOf = (career: Career, skill: SkillId): SkillState =>
  hasSkill(career, skill) ? 'learnt' : isOpenToLearn(career, skill) ? 'open' : 'locked'

/**
 * The captain's level and his three skill trees, in a window over the map.
 * Hovering a skill (or tapping it, on a phone) shows what it does; a chosen
 * skill that is open to learn offers its button in that note.
 */
export const SkillTreeDialog = ({ game, onLearn, onClose }: SkillTreeDialogProps) => {
  const { career, captain } = game
  const [hovered, setHovered] = useState<SkillId>()
  const [chosen, setChosen] = useState<SkillId>()
  const [branchShown, setBranchShown] = useState<BranchId>('merchant')
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const level = levelOf(career)
  const points = freePoints(career)
  const isMax = level >= MAX_LEVEL
  const from = xpForLevel(level)
  const to = xpForLevel(level + 1)
  const share = isMax ? 1 : (career.xp - from) / (to - from)
  const shown = hovered ?? chosen

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-2"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Навички капітана"
        onClick={(event) => {
          event.stopPropagation()
          setChosen(undefined)
        }}
        className={`${PARCHMENT_CARD} flex max-h-full w-full max-w-3xl flex-col gap-3 overflow-y-auto px-4 py-3 font-serif`}
      >
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-semibold text-stone-900">
              Капітан {captain.name}
            </h3>
            <div className="mt-1 flex flex-col gap-1 font-sans text-sm">
              <p className="flex justify-between gap-3 tabular-nums">
                <span className="font-semibold text-stone-900">
                  Рівень {level} з {MAX_LEVEL}
                </span>
                <span className="text-stone-500">
                  {isMax ? 'найвищий' : `${formatAmount(career.xp)} / ${formatAmount(to)}`}
                </span>
              </p>
              <div className="h-2 overflow-hidden rounded-full border border-amber-900/30 bg-[#efe1bd]">
                <div
                  className="h-full bg-[#8a5a2b]"
                  style={{ width: `${Math.round(share * 100)}%` }}
                />
              </div>
              <p className="text-xs text-stone-500">
                {points > 0
                  ? `Вільних очок: ${points}. Обери підсвічену навичку.`
                  : 'Досвід дають прибуток від торгівлі, доручення, пасажири й виграні бої.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mt-1 text-2xl leading-none text-stone-500 hover:text-stone-900"
            aria-label="Закрити"
          >
            ×
          </button>
        </header>

        <nav className="flex gap-1 sm:hidden" aria-label="Гілки">
          {BRANCH_IDS.map((branch) => (
            <button
              key={branch}
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                setBranchShown(branch)
                setChosen(undefined)
              }}
              aria-pressed={branchShown === branch}
              className={`flex-1 rounded border px-2 py-1.5 text-sm whitespace-nowrap ${
                branchShown === branch
                  ? 'border-amber-950 bg-[#5a3a1c] text-amber-50'
                  : 'border-amber-900/40 bg-[#efe1bd] text-stone-800'
              }`}
            >
              {BRANCHES[branch].name}
              <span className="ml-1 font-sans text-xs opacity-70">
                {learntIn(career, branch)}/10
              </span>
            </button>
          ))}
        </nav>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {BRANCH_IDS.map((branch) => (
            <section
              key={branch}
              className={`flex-col gap-1 ${branch === branchShown ? 'flex' : 'hidden'} sm:flex`}
            >
              <h4 className="hidden text-center text-sm tracking-wide text-stone-600 uppercase sm:block">
                {BRANCHES[branch].name}{' '}
                <span className="font-sans text-xs normal-case">{learntIn(career, branch)}/10</span>
              </h4>
              <BranchTree
                branch={branch}
                career={career}
                points={points}
                shown={shown}
                chosen={chosen}
                onHover={setHovered}
                onChoose={setChosen}
                onLearn={(skill) => {
                  onLearn(skill)
                  setChosen(undefined)
                }}
              />
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}

const learntIn = (career: Career, branch: BranchId): number =>
  BRANCH_SKILLS[branch].filter((skill) => hasSkill(career, skill)).length

/** Where a tree's node sits, as a share of the tree's width and height. */
const spot = (skill: SkillId) => ({
  x: (SKILLS[skill].place.column + 0.5) / 3,
  y: (SKILLS[skill].place.row + 0.5) / ROWS,
})

type BranchTreeProps = {
  branch: BranchId
  career: Career
  points: number
  shown: SkillId | undefined
  chosen: SkillId | undefined
  onHover: (skill: SkillId | undefined) => void
  onChoose: (skill: SkillId | undefined) => void
  onLearn: (skill: SkillId) => void
}

const BranchTree = ({
  branch,
  career,
  points,
  shown,
  chosen,
  onHover,
  onChoose,
  onLearn,
}: BranchTreeProps) => {
  const skills = BRANCH_SKILLS[branch]
  const note = shown && SKILLS[shown].branch === branch ? shown : undefined
  return (
    <div className="relative mx-auto aspect-[3/5] w-full max-w-72">
      <svg
        viewBox="0 0 300 500"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {skills.flatMap((skill) =>
          SKILLS[skill].requires.map((needed: SkillId) => {
            const a = spot(needed)
            const b = spot(skill)
            const isWalked = hasSkill(career, skill)
            return (
              <line
                key={`${needed}-${skill}`}
                x1={a.x * 300}
                y1={a.y * 500}
                x2={b.x * 300}
                y2={b.y * 500}
                stroke={isWalked ? '#5a3a1c' : '#8a5a2b'}
                strokeOpacity={isWalked ? 0.9 : 0.35}
                strokeWidth={isWalked ? 3 : 2}
                strokeDasharray={isWalked ? undefined : '6 5'}
                vectorEffect="non-scaling-stroke"
              />
            )
          }),
        )}
      </svg>
      {skills.map((skill) => (
        <SkillNode
          key={skill}
          skill={skill}
          state={stateOf(career, skill)}
          canLearn={points > 0 && isOpenToLearn(career, skill)}
          isChosen={chosen === skill}
          onHover={onHover}
          onChoose={() => onChoose(chosen === skill ? undefined : skill)}
        />
      ))}
      {note && (
        <SkillNote
          skill={note}
          state={stateOf(career, note)}
          points={points}
          canLearn={points > 0 && isOpenToLearn(career, note)}
          onLearn={() => onLearn(note)}
        />
      )}
    </div>
  )
}

const NODE_LOOK: Record<SkillState, string> = {
  learnt: 'border-amber-950 bg-[#5a3a1c] text-[#efe1bd] shadow',
  open: 'border-amber-900/60 bg-[#fbf5e4] text-[#5a3a1c]',
  locked: 'border-amber-900/25 bg-[#efe1bd]/60 text-[#5a3a1c]/45',
}

type SkillNodeProps = {
  skill: SkillId
  state: SkillState
  canLearn: boolean
  isChosen: boolean
  onHover: (skill: SkillId | undefined) => void
  onChoose: () => void
}

const SkillNode = ({ skill, state, canLearn, isChosen, onHover, onChoose }: SkillNodeProps) => {
  const { x, y } = spot(skill)
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        onChoose()
      }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onHover(skill)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && onHover(undefined)}
      onFocus={() => onHover(skill)}
      onBlur={() => onHover(undefined)}
      aria-label={`${SKILLS[skill].name}: ${SKILLS[skill].effect}`}
      aria-pressed={isChosen}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
      className={`absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 active:scale-95 ${NODE_LOOK[state]} ${
        canLearn ? 'ring-2 ring-[#b7791f] ring-offset-1 ring-offset-[#f4e9cc]' : ''
      } ${isChosen ? 'scale-110' : ''}`}
    >
      <SkillIcon skill={skill} className="h-7 w-7" />
    </button>
  )
}

const STATE_LINE: Record<SkillState, string> = {
  learnt: 'Вивчено',
  open: 'Можна вивчити',
  locked: 'Спершу вивчи попередню',
}

type SkillNoteProps = {
  skill: SkillId
  state: SkillState
  points: number
  canLearn: boolean
  onLearn: () => void
}

/** What a skill does, beside its node: below it in the upper rows, above it lower down. */
const SkillNote = ({ skill, state, points, canLearn, onLearn }: SkillNoteProps) => {
  const { name, effect, place, requires } = SKILLS[skill]
  const { y } = spot(skill)
  const isBelow = place.row < ROWS / 2
  const side =
    place.column === 0 ? 'left-0' : place.column === 2 ? 'right-0' : 'left-1/2 -translate-x-1/2'
  const status =
    state === 'locked' && requires.length > 1
      ? 'Потрібні обидві попередні навички'
      : state === 'open' && points === 0
        ? 'Можна вивчити, коли буде вільне очко'
        : STATE_LINE[state]
  return (
    <div
      role="tooltip"
      onClick={(event) => event.stopPropagation()}
      style={
        isBelow
          ? { top: `calc(${y * 100}% + 1.9rem)` }
          : { bottom: `calc(${(1 - y) * 100}% + 1.9rem)` }
      }
      className={`absolute z-10 w-56 max-w-full rounded border border-amber-900/40 bg-[#fbf5e4] px-3 py-2 font-sans shadow-lg ${side}`}
    >
      <p className="font-serif text-base font-semibold text-stone-900">{name}</p>
      <p className="text-sm text-stone-700">{effect}</p>
      <p className="mt-1 text-xs text-stone-500">{status}</p>
      {canLearn && (
        <button
          type="button"
          onClick={onLearn}
          className={`${SEAL_BUTTON} mt-2 w-full py-1.5! text-sm whitespace-nowrap`}
        >
          Вивчити
        </button>
      )}
    </div>
  )
}
