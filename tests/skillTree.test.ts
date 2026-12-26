import { describe, expect, it } from 'vitest'
import { BRANCH_IDS, MAX_LEVEL } from '../src/data/skills.ts'
import { xpForLevel, type Career } from '../src/engine/career.ts'
import {
  BRANCH_SKILLS,
  branchEdges,
  branchRanks,
  learntIn,
  lockReasonOf,
  medalCentre,
  amountText,
  firstShutRow,
  nodeBox,
  rankTotalsOf,
  requirementsOf,
  rowGatesOf,
  ranksOf,
  edgeLookOf,
  edgePath,
  firstOfInterest,
  freePointsText,
  gainedPointsText,
  levelProgressOf,
  openSkills,
  SKILL_STAGE,
  skillFitFor,
  skillStateOf,
  treeSize,
  type TreeGeometry,
} from '../src/ui/map/skillTree.ts'

const DESK: TreeGeometry = { column: 94, row: 95, medal: 50, nameSize: 12, nameLine: 14, gutter: 0 }

const atLevel = (level: number, skills: Career['skills'] = []): Career => ({
  xp: xpForLevel(level),
  skills,
})

describe('skill states', () => {
  it('shows a mastered skill, an open one, one waiting for a point and a shut one', () => {
    const career = atLevel(8, Array(5).fill('haggler'))
    expect(skillStateOf(career, 'haggler')).toBe('learnt')
    expect(skillStateOf(career, 'masterCraft')).toBe('open')
    expect(skillStateOf(career, 'creditworthy')).toBe('locked')
    const spent = atLevel(6, Array(5).fill('haggler'))
    expect(skillStateOf(spent, 'masterCraft')).toBe('ready')
  })

  it('keeps a skill open while it still has ranks to learn', () => {
    const career = atLevel(5, ['haggler', 'haggler'])
    expect(skillStateOf(career, 'haggler')).toBe('open')
    expect(ranksOf(career, 'haggler')).toEqual({ now: 2, of: 5 })
  })

  it('says why a skill is shut', () => {
    const career = atLevel(10, ['haggler', 'haggler'])
    expect(lockReasonOf(career, 'masterCraft')).toBe('Ще 3 очки у гілці «Купець»')
    expect(lockReasonOf(atLevel(10, Array(5).fill('dealer')), 'masterCraft')).toBe(
      'Спершу Торгівець',
    )
    expect(lockReasonOf(career, 'haggler')).toBeUndefined()
  })

  it('counts every rank put into a branch', () => {
    const career = atLevel(10, ['haggler', 'haggler', 'dealer', 'selfTaught'])
    expect(learntIn(career, 'merchant')).toBe(3)
    expect(learntIn(career, 'sailor')).toBe(1)
    expect(branchRanks('merchant') + branchRanks('sailor') + branchRanks('warrior')).toBe(165)
  })

  it('lists what can be learnt and picks a branch’s first skill of interest', () => {
    const career = atLevel(3)
    expect(openSkills(career)).toEqual([
      'haggler',
      'dealer',
      'customsFriend',
      'selfTaught',
      'sharpLookout',
      'recruiter',
      'gunner',
      'boarder',
      'slippery',
    ])
    expect(firstOfInterest(career, 'merchant')).toBe('haggler')
    expect(firstOfInterest(atLevel(1, Array(5).fill('selfTaught')), 'sailor')).toBe('sharpLookout')
  })
})

/** Whether a straight piece of a line runs through the medal centred at c. */
const crosses = (
  from: { x: number; y: number },
  to: { x: number; y: number },
  c: { x: number; y: number },
  r: number,
): boolean => {
  for (let step = 0; step <= 40; step++) {
    const x = from.x + ((to.x - from.x) * step) / 40
    const y = from.y + ((to.y - from.y) * step) / 40
    if (Math.hypot(x - c.x, y - c.y) < r) return true
  }
  return false
}

/** The corners of an edge's path, read back from its «M x y V y H x V y» form. */
const cornersOf = (path: string) => {
  const parts = path.match(/[MVH][^MVH]+/g) ?? []
  const points: { x: number; y: number }[] = []
  let x = 0
  let y = 0
  for (const part of parts) {
    const values = part.slice(1).trim().split(' ').map(Number)
    if (part[0] === 'M') [x, y] = [values[0]!, values[1]!]
    if (part[0] === 'V') y = values[0]!
    if (part[0] === 'H') x = values[0]!
    points.push({ x, y })
  }
  return points
}

describe('tree lines', () => {
  it('joins each skill to what it grows from', () => {
    expect(branchEdges('merchant')).toContainEqual(['guild', 'tradingHouse'])
    expect(branchEdges('warrior')).toContainEqual(['tactician', 'flagship'])
  })

  it('runs straight down within a column and turns just above the row across columns', () => {
    expect(edgePath('haggler', 'masterCraft', DESK)).toBe('M47 52 V93')
    expect(edgePath('guild', 'tradingHouse', DESK)).toBe('M235 432 V470 H141 V473')
  })

  it('never runs a line through another medal', () => {
    for (const branch of BRANCH_IDS) {
      const medals = BRANCH_SKILLS[branch].map((skill) => ({ skill, at: medalCentre(skill, DESK) }))
      for (const [from, to] of branchEdges(branch)) {
        const corners = cornersOf(edgePath(from, to, DESK))
        for (const { skill, at } of medals) {
          if (skill === from || skill === to) continue
          for (let i = 1; i < corners.length; i++)
            expect(
              crosses(corners[i - 1]!, corners[i]!, at, DESK.medal / 2),
              `${from}→${to} over ${skill}`,
            ).toBe(false)
        }
      }
    }
  })

  it('lights walked lines and the ones that lead to an open skill', () => {
    const career = atLevel(12, [...Array(5).fill('haggler'), 'masterCraft'])
    expect(edgeLookOf(career, 'haggler', 'masterCraft')).toBe('walked')
    expect(edgeLookOf(career, 'dealer', 'marketWise')).toBe('faint')
    expect(edgeLookOf(atLevel(12, Array(5).fill('haggler')), 'haggler', 'masterCraft')).toBe('next')
  })

  it('fits the desk tree in the mock-up’s 282 × 560 box', () => {
    const size = treeSize(DESK)
    expect(size.width).toBe(282)
    expect(size.height).toBeLessThanOrEqual(560)
  })
})

describe('level progress', () => {
  it('measures the way to the next level', () => {
    const from = xpForLevel(9)
    const to = xpForLevel(10)
    const progress = levelProgressOf({ xp: from + (to - from) / 2, skills: [] })
    expect(progress.level).toBe(9)
    expect(progress.next).toBe(to)
    expect(progress.missing).toBe((to - from) / 2)
    expect(progress.share).toBeCloseTo(0.5)
  })

  it('stays full at the top level', () => {
    const progress = levelProgressOf(atLevel(MAX_LEVEL))
    expect(progress.isTop).toBe(true)
    expect(progress.share).toBe(1)
    expect(progress.missing).toBe(0)
  })
})

describe('words', () => {
  it('agrees the number with the noun', () => {
    expect(freePointsText(1)).toBe('1 вільне очко навичок')
    expect(freePointsText(3)).toBe('3 вільні очки навичок')
    expect(freePointsText(5)).toBe('5 вільних очок навичок')
    expect(freePointsText(11)).toBe('11 вільних очок навичок')
    expect(freePointsText(21)).toBe('21 вільне очко навичок')
    expect(gainedPointsText(1)).toBe('+1 очко навичок')
    expect(gainedPointsText(2)).toBe('+2 очки навичок')
  })
})

describe('window fit', () => {
  it('lays the ledger beside the trees on a computer and a tablet lying down', () => {
    expect(skillFitFor(1280, 720)).toEqual({ layout: 'desk', scale: expect.closeTo(1.02, 2) })
    expect(skillFitFor(1180, 820).layout).toBe('desk')
  })

  it('stacks one tree under tabs on an upright phone and tablet', () => {
    expect(skillFitFor(390, 844).layout).toBe('tall')
    expect(skillFitFor(820, 1180).layout).toBe('tall')
  })

  it('puts the tree beside the ledger on a phone lying down', () => {
    const fit = skillFitFor(844, 390)
    expect(fit.layout).toBe('wide')
    expect(fit.scale).toBeGreaterThan(0.9)
  })
})

describe('skill note texts', () => {
  it('writes amounts the Ukrainian way', () => {
    expect(amountText(1.8, '%')).toBe('1,8%')
    expect(amountText(0.4, 'дук.')).toBe('0,4 дук.')
    expect(amountText(1, 'порт')).toBe('1 порт')
    expect(amountText(3, 'порт')).toBe('3 порти')
    expect(amountText(5, 'порт')).toBe('5 портів')
  })

  it('shows rank totals now, after the next rank and at the last', () => {
    expect(rankTotalsOf(atLevel(1), 'haggler')).toBe('Перший ранг 0,6% · на 5/5 3%')
    expect(rankTotalsOf(atLevel(5, ['haggler', 'haggler']), 'haggler')).toBe(
      'Зараз 1,2% · після рангу 1,8% · на 5/5 3%',
    )
    expect(rankTotalsOf(atLevel(8, Array(5).fill('haggler')), 'haggler')).toBe('Разом 3%')
  })

  it('lists what a shut skill still needs, ticking what is met', () => {
    const needs = requirementsOf(atLevel(1), 'creditworthy')
    expect(needs.some((need) => need.text.includes('«') && !need.isMet)).toBe(true)
    expect(needs.at(-1)).toEqual({ text: 'Вільне очко навичок', isMet: false })
    expect(requirementsOf(atLevel(3), 'haggler')).toEqual([])
  })

  it('marks which rows of a branch are open and the first shut one', () => {
    const fresh = atLevel(1)
    const branch = BRANCH_IDS[0]
    expect(rowGatesOf(fresh, branch)[0]?.isOpen).toBe(true)
    expect(firstShutRow(fresh, branch)).toBe(1)
  })
})

describe('tree lying on its side', () => {
  it('swaps rows and columns so rows run left to right', () => {
    const across: TreeGeometry = { ...DESK, across: true }
    const upright = nodeBox('marketWise', DESK)
    const sideways = nodeBox('marketWise', across)
    expect(sideways.left).toBeGreaterThan(nodeBox('haggler', across).left)
    expect(upright.top).toBeGreaterThan(nodeBox('haggler', DESK).top)
    const size = treeSize(across)
    expect(size.width).toBeGreaterThan(size.height)
  })
})

describe('the skill window on a phone with a camera cut-out', () => {
  it('shrinks to stay clear of it', () => {
    const insets = { top: 59, right: 0, bottom: 34, left: 0 }
    const { layout, scale } = skillFitFor(393, 852, insets)
    expect(layout).toBe('tall')
    expect(SKILL_STAGE.tall.height * scale).toBeLessThanOrEqual(852 - 59 - 34)
  })
})
