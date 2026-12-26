import type { PortId } from '../../data/ports.ts'
import type { ConvoyOrder, ConvoyRoute } from '../../engine/convoys.ts'

export type ConvoyActions = {
  hire: () => void
  setRoute: (id: string, route: ConvoyRoute | undefined) => void
  /** Sets the captain to carrying supplies from a port to the island. */
  supply: (id: string, port: PortId) => void
  arm: (id: string) => void
  /** Sends the captain an order to carry out in a port, wherever he is now. */
  order: (id: string, order: ConvoyOrder) => void
  /** Sells or pays off a ship lying in the player's own port, on the spot. */
  settle: (id: string, kind: 'sell' | 'dismiss') => void
}
