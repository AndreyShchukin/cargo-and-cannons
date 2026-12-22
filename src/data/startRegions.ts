import type { PortId } from './ports.ts'

/** Home waters a new captain picks first; the ports of each follow, big and easy ones first. */
export const START_REGION_IDS = ['iberia', 'northSea', 'baltic', 'mediterranean'] as const

export type StartRegionId = (typeof START_REGION_IDS)[number]

export type StartRegion = {
  id: StartRegionId
  name: string
  /** What trading in these waters is like. */
  about: string
  ports: readonly [PortId, ...PortId[]]
}

export const START_REGIONS = {
  iberia: {
    id: 'iberia',
    name: 'Іберія',
    about: 'Вино, сіль і цукор на краю Атлантики. Звідси найближче до островів і Нового Світу.',
    ports: ['lisbon', 'seville', 'madeira'],
  },
  northSea: {
    id: 'northSea',
    name: 'Північне море',
    about: 'Сукно, риба й багаті покупці. Між Амстердамом, Антверпеном і Лондоном лише кілька днів.',
    ports: ['amsterdam', 'antwerp', 'london', 'bergen'],
  },
  baltic: {
    id: 'baltic',
    name: 'Балтика',
    about: 'Зерно, дерево, хутро й дешева провізія. Море тісне, а на захід веде шлях повз Данію.',
    ports: ['gdansk', 'lubeck'],
  },
  mediterranean: {
    id: 'mediterranean',
    name: 'Середземномор’я',
    about: 'Спеції, вино й хутро між давніми республіками та володіннями султана.',
    ports: ['genoa', 'venice', 'marseille', 'alexandria', 'istanbul'],
  },
} as const satisfies Record<StartRegionId, StartRegion>

/** The waters a starting port lies in. */
export const startRegionOf = (portId: PortId): StartRegionId =>
  START_REGION_IDS.find((id) => {
    const { ports }: StartRegion = START_REGIONS[id]
    return ports.includes(portId)
  }) ?? START_REGION_IDS[0]
