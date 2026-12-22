import type { PortId } from '../../data/ports.ts'
import type { Rival } from '../../engine/games/tavernTable.ts'

export type Headgear = 'cap' | 'brim' | 'scarf' | 'turban' | 'straw'

export type RivalLook = {
  skin: string
  headgear: Headgear
  cloth: string
  shirt: string
  hair: string
  /** A ship's boy has no beard; a boatswain has a full one. */
  beard: 'none' | 'moustache' | 'full'
}

const TURBANS: readonly PortId[] = ['istanbul', 'alexandria', 'mocha', 'hormuz', 'surat']
const STRAW_HATS: readonly PortId[] = ['nagasaki', 'macao', 'manila', 'ambon', 'bantam']
const INDIAN_OCEAN: readonly PortId[] = [
  'surat',
  'goa',
  'cochin',
  'colombo',
  'mozambique',
  'elmina',
]
const LEVANT: readonly PortId[] = ['istanbul', 'alexandria', 'mocha', 'hormuz']

// Dyes a sailor of 1600 could pay for: walnut, slate, olive, brick, ochre, undyed linen.
const CLOTHS = ['#5a3a1c', '#3f5a66', '#5c6233', '#7a3d28', '#9a7436'] as const
const SHIRTS = ['#c9b78f', '#b7a57f', '#8c8468', '#a98d64'] as const
const HAIRS = ['#2a1a10', '#4a2f1a', '#7a5a36', '#8d8578'] as const

const CAPS = ['cap', 'brim', 'scarf'] as const satisfies readonly Headgear[]

const pickFrom = <T>(list: readonly [T, ...T[]], key: number): T =>
  list[key % list.length] ?? list[0]

const skinOf = (home: PortId): string => {
  if (INDIAN_OCEAN.includes(home)) return '#8f5f3f'
  if (STRAW_HATS.includes(home) || home === 'malacca') return '#b98458'
  if (LEVANT.includes(home)) return '#b07c55'
  return '#c8936d'
}

/** How a rival looks: his home shore and his name settle it, so the same man always looks the same. */
export const rivalLook = ({ name, home, skill }: Rival): RivalLook => {
  const key = [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)
  const headgear = TURBANS.includes(home)
    ? 'turban'
    : STRAW_HATS.includes(home)
      ? 'straw'
      : pickFrom<Headgear>(CAPS, key)
  return {
    skin: skinOf(home),
    headgear,
    cloth: pickFrom(CLOTHS, key >>> 3),
    shirt: pickFrom(SHIRTS, key >>> 6),
    hair: skill === 'boatswain' ? '#8d8578' : pickFrom(HAIRS, key >>> 9),
    beard: skill === 'boy' ? 'none' : skill === 'boatswain' ? 'full' : 'moustache',
  }
}
