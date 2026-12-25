import { PORT_IDS, type PortId } from '../data/ports.ts'
import {
  DUTCHMAN_RELIC,
  KRAKEN_RELIC,
  RELIC_IDS,
  RELIC_TASTE,
  RELICS,
  type Relic,
  type RelicId,
  type RelicPower,
} from '../data/relics.ts'
import { NEW_RELIC_WEIGHT } from '../data/treasure.ts'
import { createRng, type Rng } from './rng.ts'

/** What the relics a captain owns add up to in one power, as a share: 0 without any. */
export const relicPower = (relics: readonly RelicId[] | undefined, power: RelicPower): number =>
  (relics ?? []).reduce((sum, id) => sum + ((RELICS[id] as Relic).powers[power] ?? 0), 0)

const BURIED_RELICS = RELIC_IDS.filter((id) => id !== KRAKEN_RELIC && id !== DUTCHMAN_RELIC)

/** The relic at the bottom of a chest: any may turn up again, but a new one is likelier. */
export const rollRelic = (relics: readonly RelicId[] | undefined, rng: Rng): RelicId => {
  const weightOf = (id: RelicId): number => (relics?.includes(id) ? 1 : NEW_RELIC_WEIGHT)
  let left = rng() * BURIED_RELICS.reduce((sum, id) => sum + weightOf(id), 0)
  return BURIED_RELICS.find((id) => (left -= weightOf(id)) < 0) ?? RELIC_IDS[0]
}

/** What the antiquary of a port pays for a spare relic: the same on every visit. */
export const relicPrice = (id: RelicId, portId: PortId): number => {
  const rng = createRng(PORT_IDS.indexOf(portId) * 7919 + RELIC_IDS.indexOf(id) * 104_729 + 17)
  const taste = RELIC_TASTE.min + rng() * (RELIC_TASTE.max - RELIC_TASTE.min)
  return Math.round((RELICS[id].value * taste) / 100) * 100
}

/** Of these ports, the one that pays most for a relic. */
export const bestRelicPort = (
  id: RelicId,
  ports: readonly PortId[],
): { portId: PortId; price: number } | undefined =>
  ports
    .map((portId) => ({ portId, price: relicPrice(id, portId) }))
    .reduce<
      { portId: PortId; price: number } | undefined
    >((best, each) => (best && best.price >= each.price ? best : each), undefined)
