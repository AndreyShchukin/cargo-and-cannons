import { GOODS, type GoodId } from './goods.ts'

export const PORT_IDS = ['lisbon', 'antwerp', 'genoa', 'gdansk', 'madeira', 'alexandria'] as const

export type PortId = (typeof PORT_IDS)[number]

/** How a port relates to a good: it decides the stock the port drifts back to. */
export type GoodRole = 'produces' | 'consumes' | 'neutral'

export type Port = {
  id: PortId
  name: string
  produces: readonly GoodId[]
  consumes: readonly GoodId[]
}

export const PORTS = {
  lisbon: { id: 'lisbon', name: 'Лісабон', produces: ['wine'], consumes: ['spices', 'sugar'] },
  antwerp: { id: 'antwerp', name: 'Антверпен', produces: ['cloth'], consumes: ['wine', 'sugar'] },
  genoa: { id: 'genoa', name: 'Генуя', produces: ['cloth', 'wine'], consumes: ['wood'] },
  gdansk: {
    id: 'gdansk',
    name: 'Гданськ',
    produces: ['wood', 'grain'],
    consumes: ['wine', 'cloth'],
  },
  madeira: { id: 'madeira', name: 'Мадейра', produces: ['sugar'], consumes: ['grain', 'cloth'] },
  alexandria: {
    id: 'alexandria',
    name: 'Александрія',
    produces: ['spices'],
    consumes: ['wood', 'cloth'],
  },
} as const satisfies Record<PortId, Port>

/** Target stock as a multiple of the good's reference stock, by role. */
export const TARGET_STOCK_FACTOR = {
  produces: 3,
  neutral: 1,
  consumes: 0.3,
} as const satisfies Record<GoodRole, number>

export const goodRole = (portId: PortId, goodId: GoodId): GoodRole => {
  const port: Port = PORTS[portId]
  if (port.produces.includes(goodId)) return 'produces'
  if (port.consumes.includes(goodId)) return 'consumes'
  return 'neutral'
}

/** Stock the port's market drifts back to each day. */
export const targetStock = (portId: PortId, goodId: GoodId): number =>
  Math.round(GOODS[goodId].referenceStock * TARGET_STOCK_FACTOR[goodRole(portId, goodId)])

/** «Моряки з Генуї»: each port's name after «з», for the tavern. */
export const PORT_FROM = {
  lisbon: 'з Лісабона',
  antwerp: 'з Антверпена',
  genoa: 'з Генуї',
  gdansk: 'з Гданська',
  madeira: 'з Мадейри',
  alexandria: 'з Александрії',
} as const satisfies Record<PortId, string>
