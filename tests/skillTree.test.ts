import { describe, expect, it } from 'vitest'
import { BRANCH_IDS, MAX_LEVEL } from '../src/data/skills.ts'
import { xpForLevel, type Career } from '../src/engine/career.ts'
import {
  branchEdges,
  edgeLookOf,
  edgePath,
  firstOfInterest,
  freePointsText,
  gainedPointsText,
  levelProgressOf,
  openSkills,
  skillFitFor,
  skillStateOf,
  treeSize,
  type TreeGeometry,
} from '../src/ui/map/skillTree.ts'

const DESK: TreeGeometry = { column: 94, row: 95, medal: 50, nameSize: 12, nameLine: 14 }

const atLevel = (level: number, skills: Career['skills'] = []): Career => ({
  xp: xpForLevel(level),
  skills,
})

describe('skill states', () => {
  it('shows a learnt skill, an open one, one waiting for a point and a shut one', () => {
    const career = atLevel(3, ['haggler'])
    expect(skillStateOf(career, 'haggler')).toBe('learnt')
    expect(skillStateOf(career, 'dealer')).toBe('open')
    expect(skillStateOf(career, 'marketWise')).toBe('locked')
    const spent = atLevel(2, ['haggler'])
    expect(skillStateOf(spent, 'dealer')).toBe('ready')
  })

  it('opens the crowning skill only after both lines end', () => {
    const career = atLevel(12, ['haggler', 'dealer', 'marketWise', 'wellConnected', 'creditworthy'])
    expect(skillStateOf(career, 'usurer')).toBe('locked')
  })

  it('lists what can be learnt and picks a branch’s first skill of interest', () => {
    const career = atLevel(3, ['haggler'])
    expect(openSkills(career)).toEqual(['dealer', 'masterCraft', 'selfTaught', 'gunner'])
    expect(firstOfInterest(career, 'merchant')).toBe('dealer')
    expect(firstOfInterest(atLevel(1), 'sailor')).toBe('selfTaught')
  })
})

describe('tree lines', () => {
  it('joins every branch with ten lines, the crown fed by both lines', () => {
    for (const branch of BRANCH_IDS) expect(branchEdges(branch)).toHaveLength(10)
  })

  it('runs straight down within a column and turns at the medal’s side across columns', () => {
    expect(edgePath('dealer', 'marketWise', DESK)).toBe('M47 147 V188')
    expect(edgePath('haggler', 'dealer', DESK)).toBe('M116 25 H47 V93')
    expect(edgePath('haggler', 'masterCraft', DESK)).toBe('M166 25 H235 V93')
  })

  it('lights walked lines and the ones that lead to an open skill', () => {
    const career = atLevel(3, ['haggler', 'dealer'])
    expect(edgeLookOf(career, 'haggler', 'dealer')).toBe('walked')
    expect(edgeLookOf(career, 'dealer', 'marketWise')).toBe('next')
    expect(edgeLookOf(career, 'marketWise', 'wellConnected')).toBe('faint')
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
