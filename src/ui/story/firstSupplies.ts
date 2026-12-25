import type { GoodId } from '../../data/goods.ts'
import { tradedGoods, type PortId } from '../../data/ports.ts'

/** What the camp waits for most. */
export const NEEDED = [
  { goodId: 'grain', name: 'зерно' },
  { goodId: 'wood', name: 'дерево' },
] as const satisfies readonly { goodId: GoodId; name: string }[]

/** Where the two things the camp waits for can be had, as far as this port goes. */
export const suppliesHere = (portId: PortId): string => {
  const sold = NEEDED.filter(({ goodId }) => tradedGoods(portId).includes(goodId))
  const [first, second] = sold
  if (first && second) return 'І те, і те є на тутешньому ринку.'
  if (first) return `Тут торгують лише одним із них: ${first.name}. Решту шукай в інших портах.`
  return 'Тут їх не продають, шукай в інших портах.'
}
