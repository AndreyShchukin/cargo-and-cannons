import {
  CLEARING_DAYS,
  CLEARING_NEED,
  QUARTER_PLACE_IDS,
  type JournalPageId,
  type QuarterPlaceId,
} from '../data/oldQuarter.ts'
import { workDay, type Site } from './island.ts'

/** The first town's quarter: what is cleared, what was found there and which pages have been read. */
export type OldQuarter = {
  sites: Record<QuarterPlaceId, Site>
  /** The day the captain took what was useful in a house. */
  finds: Partial<Record<QuarterPlaceId, number>>
  /** The day the captain found a house's page of the journal. */
  pages: Partial<Record<QuarterPlaceId, number>>
  /** The day each page was read at school. */
  read: Partial<Record<JournalPageId, number>>
}

export const createOldQuarter = (): OldQuarter => ({
  sites: {
    belfry: { given: {} },
    bakery: { given: {} },
    pilot: { given: {} },
    dock: { given: {} },
    founder: { given: {} },
  },
  finds: {},
  pages: {},
  read: {},
})

export const isCleared = ({ sites }: OldQuarter, place: QuarterPlaceId): boolean =>
  sites[place].builtOn !== undefined

/** The house the people are clearing now; they take on one at a time. */
export const clearingNow = ({ sites }: OldQuarter): QuarterPlaceId | undefined =>
  QUARTER_PLACE_IDS.find((place) => sites[place].daysLeft !== undefined)

/** Whether something in a cleared house has not been found yet. */
export const isUnexplored = (quarter: OldQuarter, place: QuarterPlaceId): boolean =>
  isCleared(quarter, place) &&
  (quarter.finds[place] === undefined || quarter.pages[place] === undefined)

/** Wood a house still lacks before it can be cleared. */
export const woodLacking = ({ sites }: OldQuarter, place: QuarterPlaceId): number => {
  const { given, daysLeft, builtOn } = sites[place]
  return daysLeft !== undefined || builtOn !== undefined
    ? 0
    : CLEARING_NEED.units - (given[CLEARING_NEED.goodId] ?? 0)
}

/** The first house in line: all its wood is there, and the people are busy with another. */
export const nextInLine = (quarter: OldQuarter): QuarterPlaceId | undefined =>
  QUARTER_PLACE_IDS.find((place) => isInLine(quarter, place))

export const isInLine = (quarter: OldQuarter, place: QuarterPlaceId): boolean =>
  !isCleared(quarter, place) &&
  quarter.sites[place].daysLeft === undefined &&
  woodLacking(quarter, place) === 0

const withSite = (quarter: OldQuarter, place: QuarterPlaceId, site: Site): OldQuarter => ({
  ...quarter,
  sites: { ...quarter.sites, [place]: site },
})

/** The people take on the next house in line, unless they are busy. */
const withNextStarted = (quarter: OldQuarter): OldQuarter => {
  const place = clearingNow(quarter) ? undefined : nextInLine(quarter)
  return place
    ? withSite(quarter, place, { ...quarter.sites[place], daysLeft: CLEARING_DAYS })
    : quarter
}

/** Puts wood by a house; with all of it there the house waits its turn, or the work starts. */
export const giveWoodTo = (
  quarter: OldQuarter,
  place: QuarterPlaceId,
  units: number,
): OldQuarter => {
  const lacking = woodLacking(quarter, place) - units
  const given = { [CLEARING_NEED.goodId]: CLEARING_NEED.units - lacking }
  return withNextStarted(withSite(quarter, place, { given }))
}

/** A day's work among the stones. */
export const workQuarter = (quarter: OldQuarter, day: number): OldQuarter => {
  const place = clearingNow(quarter)
  return place
    ? withNextStarted(withSite(quarter, place, workDay(quarter.sites[place], day)))
    : quarter
}

/** The house whose wood is the furthest along, or the next one in order; undefined once none is left. */
export const nextToClear = (quarter: OldQuarter): QuarterPlaceId | undefined =>
  QUARTER_PLACE_IDS.filter((place) => woodLacking(quarter, place) > 0).sort(
    (a, b) => woodLacking(quarter, a) - woodLacking(quarter, b),
  )[0]
