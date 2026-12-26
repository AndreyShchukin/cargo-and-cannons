import { createContext, useContext } from 'react'
import type { ResidentId } from '../../data/village.ts'

/** Under the king's governor Ilse and Beatris are gone, and nobody speaks in their names any more. */
export const HaveLeft = createContext(false)

const LEAVERS: readonly ResidentId[] = ['ilse', 'beatris']

/** Whether this one of the island's people has gone away for good. */
export const useIsGone = (who: ResidentId): boolean => {
  const haveLeft = useContext(HaveLeft)
  return haveLeft && LEAVERS.includes(who)
}
