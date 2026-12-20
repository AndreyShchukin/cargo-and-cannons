import { nextTitle, titleOf } from '../../engine/titles.ts'
import { useEffect, useState } from 'react'
import {
  BRANCH_IDS,
  BRANCHES,
  MAX_LEVEL,
  ROW_POINTS,
  SKILL_IDS,
  SKILLS,
  type BranchId,
  type SkillId,
} from '../../data/skills.ts'
import {
  freePoints,
  hasSkill,
  isMastered,
  isOpenToLearn,
  isRowOpen,
  levelOf,
  pointsIn,
  rankOf,
  xpForLevel,
  type Career,
} from '../../engine/career.ts'

/**
 * What the skill window draws, worked out apart from React: each skill's state,
 * the lines of every branch's tree, the level bar and the window's fit.
 */

/**
 * learnt: every rank known. open: a rank can be learnt now. ready: its line is
 * reached but no point is free. locked: its row is shut or an earlier skill is
 * still missing.
 */
export type SkillState = 'learnt' | 'open' | 'ready' | 'locked'

export const skillStateOf = (career: Career, skill: SkillId): SkillState => {
  if (isMastered(career, skill)) return 'learnt'
  if (!isOpenToLearn(career, skill)) return 'locked'
  return freePoints(career) > 0 ? 'open' : 'ready'
}

export const BRANCH_SKILLS = Object.fromEntries(
  BRANCH_IDS.map((branch) => [branch, SKILL_IDS.filter((skill) => SKILLS[skill].branch === branch)]),
) as Record<BranchId, SkillId[]>

/** Points put into a branch: every rank of every skill in it. */
export const learntIn = (career: Career, branch: BranchId): number => pointsIn(career, branch)

/** Every rank a branch holds. */
export const branchRanks = (branch: BranchId): number =>
  BRANCH_SKILLS[branch].reduce((sum, skill) => sum + SKILLS[skill].ranks, 0)

/** A skill's ranks: learnt so far and in all. */
export const ranksOf = (career: Career, skill: SkillId) => ({
  now: rankOf(career, skill),
  of: SKILLS[skill].ranks,
})

/** Why a shut skill is shut: points still missing in its branch, then skills to learn first. */
export const lockReasonOf = (career: Career, skill: SkillId): string | undefined => {
  if (isOpenToLearn(career, skill) || isMastered(career, skill)) return undefined
  const { branch, place, requires } = SKILLS[skill]
  if (!isRowOpen(career, skill)) {
    const missing = (ROW_POINTS[place.row] ?? 0) - pointsIn(career, branch)
    return `Ще ${pointsWord(missing)} у гілці «${BRANCHES[branch].name}»`
  }
  const needed = requires.filter((id: SkillId) => !hasSkill(career, id))
  return needed.length > 0 ? `Спершу ${needed.map((id) => SKILLS[id].name).join(' і ')}` : undefined
}

/** «1 очко», «3 очки», «5 очок». */
export const pointsWord = (points: number): string => {
  const last = points % 10
  const tens = points % 100
  const word =
    last === 1 && tens !== 11
      ? 'очко'
      : last >= 2 && last <= 4 && (tens < 10 || tens >= 20)
        ? 'очки'
        : 'очок'
  return `${points} ${word}`
}

/** Skills that can be learnt right now, branch by branch. */
export const openSkills = (career: Career): SkillId[] =>
  SKILL_IDS.filter((skill) => isOpenToLearn(career, skill))

/** The skill a branch shows first: the first one open to learn, else its first skill. */
export const firstOfInterest = (career: Career, branch: BranchId): SkillId =>
  BRANCH_SKILLS[branch].find((skill) => isOpenToLearn(career, skill)) ?? BRANCH_SKILLS[branch][0]!

/** Sizes of one tree: column width, row height, medal size and its caption. */
export type TreeGeometry = {
  column: number
  row: number
  medal: number
  nameSize: number
  nameLine: number
}

export const treeSize = (geometry: TreeGeometry) => ({
  width: geometry.column * 3,
  height: geometry.row * 5 + geometry.medal + geometry.nameLine * 2 + 4,
})

/** The centre of a skill's medal inside its tree. */
export const medalCentre = (skill: SkillId, geometry: TreeGeometry) => {
  const { column, row } = SKILLS[skill].place
  return {
    x: geometry.column / 2 + column * geometry.column,
    y: row * geometry.row + geometry.medal / 2,
  }
}

/**
 * The line from a skill to one that grows from it: straight down within a
 * column; down, across just above the row it leads to, and down again when it
 * changes column, so it never crosses a medal of its own row.
 */
export const edgePath = (from: SkillId, to: SkillId, geometry: TreeGeometry): string => {
  const p = medalCentre(from, geometry)
  const q = medalCentre(to, geometry)
  const r = geometry.medal / 2
  if (p.x === q.x) return `M${p.x} ${p.y + r + 2} V${q.y - r - 2}`
  const elbow = q.y - r - 5
  return `M${p.x} ${p.y + r + 2} V${elbow} H${q.x} V${q.y - r - 2}`
}

/** walked: both ends begun. next: leads to a skill open to learn. faint: the rest. */
export type EdgeLook = 'walked' | 'next' | 'faint'

export const edgeLookOf = (career: Career, from: SkillId, to: SkillId): EdgeLook =>
  hasSkill(career, from) && hasSkill(career, to)
    ? 'walked'
    : hasSkill(career, from) && isOpenToLearn(career, to)
      ? 'next'
      : 'faint'

/** Every line of a branch's tree, parent first. */
export const branchEdges = (branch: BranchId): [SkillId, SkillId][] =>
  BRANCH_SKILLS[branch].flatMap((skill) =>
    SKILLS[skill].requires.map((needed: SkillId): [SkillId, SkillId] => [needed, skill]),
  )

export type LevelProgress = {
  level: number
  isTop: boolean
  xp: number
  /** Experience the next level asks for in all. */
  next: number
  /** Experience still missing to the next level. */
  missing: number
  /** Share of the way from this level to the next, 0–1. */
  share: number
  /** The captain's rank: «Шкіпер», «Капітан»… */
  title: string
  /** The next rank and the level it comes at, if any is left. */
  nextTitle?: { name: string; level: number }
}

export const levelProgressOf = (career: Career): LevelProgress => {
  const level = levelOf(career)
  const isTop = level >= MAX_LEVEL
  const from = xpForLevel(level)
  const next = xpForLevel(level + 1)
  const ahead = nextTitle(level)
  return {
    level,
    isTop,
    xp: career.xp,
    next,
    missing: isTop ? 0 : Math.max(0, next - career.xp),
    share: isTop ? 1 : Math.min(1, Math.max(0, (career.xp - from) / Math.max(1, next - from))),
    title: titleOf(level).name,
    ...(ahead && { nextTitle: { name: ahead.name, level: ahead.level } }),
  }
}

/** «1 вільне очко навичок», «3 вільні очки навичок», «5 вільних очок навичок». */
export const freePointsText = (points: number): string => {
  const last = points % 10
  const tens = points % 100
  const words =
    last === 1 && tens !== 11
      ? 'вільне очко навичок'
      : last >= 2 && last <= 4 && (tens < 10 || tens >= 20)
        ? 'вільні очки навичок'
        : 'вільних очок навичок'
  return `${points} ${words}`
}

/** «+1 очко навичок», «+2 очки навичок». */
export const gainedPointsText = (points: number): string => {
  const last = points % 10
  const tens = points % 100
  const word =
    last === 1 && tens !== 11 ? 'очко' : last >= 2 && last <= 4 && (tens < 10 || tens >= 20) ? 'очки' : 'очок'
  return `+${points} ${word} навичок`
}

/**
 * desk: the ledger beside all three trees (computer, tablet lying down).
 * tall: one tree under tabs, its note below (phone or tablet upright).
 * wide: the ledger and tabs on the left, one tree on the right (phone lying down).
 */
export type SkillLayout = 'desk' | 'tall' | 'wide'

export const SKILL_STAGE: Record<SkillLayout, { width: number; height: number; maxScale: number }> = {
  desk: { width: 1240, height: 688, maxScale: 1.25 },
  tall: { width: 374, height: 812, maxScale: 1.6 },
  wide: { width: 820, height: 380, maxScale: 1.25 },
}

/** Room left around the window on every side, in screen pixels. */
const MARGIN = 8

export type SkillFit = { layout: SkillLayout; scale: number }

export const skillFitFor = (width: number, height: number): SkillFit => {
  const layout: SkillLayout =
    height > width ? 'tall' : height < 560 || width < 900 ? 'wide' : 'desk'
  const stage = SKILL_STAGE[layout]
  const scale = Math.min(
    (width - MARGIN * 2) / stage.width,
    (height - MARGIN * 2) / stage.height,
    stage.maxScale,
  )
  return { layout, scale: Math.max(0.3, scale) }
}

/** The layout and scale that fit the window now, kept up to date on resize and turning. */
export const useSkillFit = (): SkillFit => {
  const [fit, setFit] = useState<SkillFit>(() => skillFitFor(window.innerWidth, window.innerHeight))
  useEffect(() => {
    const update = () => setFit(skillFitFor(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])
  return fit
}
