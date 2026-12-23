import { RELIC_IDS, RELICS, type Relic, type RelicId, type RelicPower } from '../data/relics.ts'

/** What the relics a captain owns add up to in one power, as a share: 0 without any. */
export const relicPower = (relics: readonly RelicId[] | undefined, power: RelicPower): number =>
  (relics ?? []).reduce((sum, id) => sum + ((RELICS[id] as Relic).powers[power] ?? 0), 0)

/** Relics still to be found. */
export const unfoundRelics = (relics: readonly RelicId[] | undefined): RelicId[] =>
  RELIC_IDS.filter((id) => !relics?.includes(id))
