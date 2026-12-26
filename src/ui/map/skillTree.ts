import { safeInsets, type Insets } from '../../platform/safeArea.ts'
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
  type Skill,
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

/**
 * Sizes of one tree. Standing (`across` unset) its rows go down the page and
 * the row marks stand in a gutter on the left; lying (`across`) the rows go
 * left to right, each a column, with the marks in a band above. `column` is
 * always the step between the branch's three lanes, `row` the step between rows.
 */
export type TreeGeometry = {
  column: number
  row: number
  medal: number
  nameSize: number
  nameLine: number
  /** Room for the row marks: a gutter on the left, or a band on top when lying. */
  gutter: number
  across?: boolean
}

/** Rows in every branch. */
export const TREE_ROWS = ROW_POINTS.length

/** Height of a medal with two lines of caption under it. */
const nodeHeight = (geometry: TreeGeometry) => geometry.medal + geometry.nameLine * 2 + 4

export const treeSize = (geometry: TreeGeometry) =>
  geometry.across
    ? {
        width: geometry.row * TREE_ROWS,
        height: geometry.gutter + geometry.column * 2 + nodeHeight(geometry),
      }
    : {
        width: geometry.gutter + geometry.column * 3,
        height: geometry.row * (TREE_ROWS - 1) + nodeHeight(geometry),
      }

/** Where a skill's box sits in its tree, and how wide its caption may run. */
export const nodeBox = (skill: SkillId, geometry: TreeGeometry) => {
  const { column, row } = SKILLS[skill].place
  return geometry.across
    ? { left: row * geometry.row, top: geometry.gutter + column * geometry.column, width: geometry.row }
    : { left: geometry.gutter + column * geometry.column, top: row * geometry.row, width: geometry.column }
}

/** The centre of a skill's medal inside its tree. */
export const medalCentre = (skill: SkillId, geometry: TreeGeometry) => {
  const box = nodeBox(skill, geometry)
  return { x: box.left + box.width / 2, y: box.top + geometry.medal / 2 }
}

/**
 * The line from a skill to one that grows from it. Standing: straight down
 * within a lane; down, across just above the row it leads to, and down again
 * when it changes lane, so it never crosses a medal of its own row. Lying:
 * the same turned on its side, turning halfway between two rows, where no
 * caption reaches.
 */
export const edgePath = (from: SkillId, to: SkillId, geometry: TreeGeometry): string => {
  const p = medalCentre(from, geometry)
  const q = medalCentre(to, geometry)
  const r = geometry.medal / 2
  if (geometry.across) {
    if (p.y === q.y) return `M${p.x + r + 2} ${p.y} H${q.x - r - 2}`
    const elbow = q.x - geometry.row / 2
    return `M${p.x + r + 2} ${p.y} H${elbow} V${q.y} H${q.x - r - 2}`
  }
  if (p.x === q.x) return `M${p.x} ${p.y + r + 2} V${q.y - r - 2}`
  const elbow = q.y - r - 5
  return `M${p.x} ${p.y + r + 2} V${elbow} H${q.x} V${q.y - r - 2}`
}

/** Each row of a branch: the points it opens at, and whether it is open now. */
export const rowGatesOf = (career: Career, branch: BranchId) =>
  ROW_POINTS.map((points, row) => ({ row, points, isOpen: pointsIn(career, branch) >= points }))

/** The first shut row of a branch, if any is still shut. */
export const firstShutRow = (career: Career, branch: BranchId): number | undefined =>
  rowGatesOf(career, branch).find((gate) => !gate.isOpen)?.row

/** «1,8%», «0,4 дук.», «2 порти»: what so many ranks add up to. */
export const amountText = (value: number, unit: '%' | 'дук.' | 'порт'): string => {
  const rounded = Math.round(value * 10) / 10
  const number = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',')
  if (unit === '%') return `${number}%`
  if (unit === 'дук.') return `${number} дук.`
  const last = rounded % 10
  const tens = rounded % 100
  const word =
    last === 1 && tens !== 11 ? 'порт' : last >= 2 && last <= 4 && (tens < 10 || tens >= 20) ? 'порти' : 'портів'
  return `${number} ${word}`
}

/**
 * What the ranks add up to, for a skill whose every rank adds the same:
 * «Зараз 1,8% · після рангу 2,4% · на 5/5 3%».
 */
export const rankTotalsOf = (career: Career, skill: SkillId): string | undefined => {
  const spec: Skill = SKILLS[skill]
  const { perRank, ranks } = spec
  if (!perRank || ranks < 2) return undefined
  const now = rankOf(career, skill)
  const total = (count: number) => amountText(perRank.value * count, perRank.unit)
  if (now >= ranks) return `Разом ${total(ranks)}`
  const most = `на ${ranks}/${ranks} ${total(ranks)}`
  return now === 0
    ? `Перший ранг ${total(1)} · ${most}`
    : `Зараз ${total(now)} · після рангу ${total(now + 1)} · ${most}`
}

/** What learning the next rank asks for, each with whether the captain has it. */
export const requirementsOf = (
  career: Career,
  skill: SkillId,
): { text: string; isMet: boolean }[] => {
  const { branch, place, requires } = SKILLS[skill]
  const needed = ROW_POINTS[place.row] ?? 0
  const has = pointsIn(career, branch)
  return [
    ...(needed > 0
      ? [
          {
            text: `${pointsWord(needed)} у гілці «${BRANCHES[branch].name}» (зараз ${has})`,
            isMet: has >= needed,
          },
        ]
      : []),
    ...requires.map((id: SkillId) => ({
      text: `«${SKILLS[id].name}», хоч один ранг`,
      isMet: hasSkill(career, id),
    })),
    ...(freePoints(career) > 0 ? [] : [{ text: 'Вільне очко навичок', isMet: false }]),
  ]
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
  tall: { width: 374, height: 846, maxScale: 1.6 },
  wide: { width: 820, height: 380, maxScale: 1.25 },
}

/** Room left around the window on every side, in screen pixels. */
const MARGIN = 8

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

const fitNow = (): SkillFit =>
  skillFitFor(window.innerWidth, window.innerHeight, safeInsets())

export type SkillFit = { layout: SkillLayout; scale: number }

export const skillFitFor = (
  width: number,
  height: number,
  insets: Insets = NO_INSETS,
): SkillFit => {
  const layout: SkillLayout =
    height > width ? 'tall' : height < 560 || width < 900 ? 'wide' : 'desk'
  const stage = SKILL_STAGE[layout]
  const scale = Math.min(
    (width - insets.left - insets.right - MARGIN * 2) / stage.width,
    (height - insets.top - insets.bottom - MARGIN * 2) / stage.height,
    stage.maxScale,
  )
  return { layout, scale: Math.max(0.3, scale) }
}

/** The layout and scale that fit the window now, kept up to date on resize and turning. */
export const useSkillFit = (): SkillFit => {
  const [fit, setFit] = useState<SkillFit>(fitNow)
  useEffect(() => {
    const update = () => setFit(fitNow())
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])
  return fit
}
