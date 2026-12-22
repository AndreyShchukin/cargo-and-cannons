import { OFFICERS, type OfficerRole } from '../data/crew.ts'
import { TEAM_OF_THREE } from '../engine/npcCaptains.ts'

/** «У команді: офіцер, лікар.»: whom another captain keeps aboard; empty when he has nobody. */
export const matesLine = (mates: readonly OfficerRole[]): string =>
  mates.length === 0
    ? ''
    : `У команді: ${mates.map((role) => OFFICERS[role].title.toLowerCase()).join(', ')}${
        mates.length >= TEAM_OF_THREE ? ' (повна)' : ''
      }.`
