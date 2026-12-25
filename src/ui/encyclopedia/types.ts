import type { AchievementId } from '../../data/achievements.ts'
import type { GoodId } from '../../data/goods.ts'
import type { PortId } from '../../data/ports.ts'
import type { RelicId } from '../../data/relics.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import type { BranchId, SkillId } from '../../data/skills.ts'
import type { StateId } from '../../data/states.ts'
import type { TavernGameId } from '../../data/tavernGames.ts'
import type { WorkshopId } from '../../data/workshops.ts'
import type { PlaceId } from '../PortScene.tsx'

/** The chapters of the book, in the order they stand in the contents. */
export const CHAPTER_IDS = [
  'ships',
  'ports',
  'goods',
  'estate',
  'states',
  'people',
  'trade',
  'sea',
  'games',
] as const

export type ChapterId = (typeof CHAPTER_IDS)[number]

/** Where a link leads: an article of some chapter. */
export type ArticleRef = { chapter: ChapterId; article: string }

/** The small inked icons beside figures and rules. */
export type IconId =
  | 'coin'
  | 'cask'
  | 'hull'
  | 'sailor'
  | 'cannon'
  | 'dividers'
  | 'scales'
  | 'pennant'
  | 'anchor'
  | 'bread'
  | 'medicine'
  | 'fleet'
  | 'chest'
  | 'scroll'
  | 'sail'
  | 'hourglass'
  | 'star'
  | 'warning'

/** One figure on its own tile. */
export type Stat = { icon: IconId; label: string; value: string }

/** A rule of the game: an icon, a few words to skim, and one short sentence. */
export type Tip = { icon: IconId; title: string; text: string }

/** A line of the small print. */
export type Detail = { label: string; text: string }

/** Names that open other articles. */
export type LinkRow = { label: string; links: readonly { name: string; to: ArticleRef }[] }

/** The painted things of the map, big enough to head an article. */
export type ArtId =
  | 'city'
  | 'town'
  | 'village'
  | 'hoy'
  | 'compass'
  | 'serpent'
  | 'hold'
  | 'hull'
  | 'guns'
  | 'food'
  | 'medicine'
  | 'crew'
  | 'coin'
  | 'chest'
  | 'errands'

export type Picture =
  | { kind: 'ship'; type: ShipTypeId }
  | { kind: 'port'; portId: PortId }
  | { kind: 'good'; goodId: GoodId }
  | { kind: 'state'; stateId: StateId }
  | { kind: 'workshop'; workshopId: WorkshopId }
  | { kind: 'place'; place: PlaceId }
  | { kind: 'game'; gameId: TavernGameId }
  | { kind: 'branch'; branch: BranchId }
  | { kind: 'event'; event: 'storm' | 'fair-wind' | 'wreck' | 'sickness' }
  | { kind: 'art'; art: ArtId }
  | { kind: 'relic'; relic: RelicId }
  | { kind: 'treasure-map' }
  | { kind: 'kraken' }
  | { kind: 'galleon' }
  | { kind: 'whale' }
  | { kind: 'dutchman' }
  | { kind: 'island' }
  | { kind: 'achievement'; achievement: AchievementId }
  | { kind: 'banner'; banner: 'licence' | 'smugglers' | 'captain' }

/** One entry of an article's list: a skill, a pirate, a rank, a relic. */
export type ListItem = { name: string; text: string; skill?: SkillId; relic?: RelicId; achievement?: AchievementId }

export type Article = {
  id: string
  name: string
  /** A few words under the name in the chapter's list. */
  note: string
  /** The heading the article stands under in the list, if the chapter is split. */
  group?: string
  picture: Picture
  /** What it is, in a sentence or two. */
  about: string
  stats: readonly Stat[]
  links?: readonly LinkRow[]
  /** How it works in the game. */
  tips: readonly Tip[]
  /** The rules of a tavern game, one a line. */
  rules?: readonly string[]
  /** The full rules, for those who want every figure. */
  details: readonly Detail[]
  list?: { title: string; items: readonly ListItem[] }
  /** What it was around 1600. */
  history?: string
}

export type Chapter = {
  id: ChapterId
  name: string
  note: string
  picture: Picture
  articles: readonly Article[]
}

/** An article as its author writes it: the small print of hand-written ones is kept in details.ts. */
export type Draft = Omit<Article, 'details'> & { details?: readonly Detail[] }
