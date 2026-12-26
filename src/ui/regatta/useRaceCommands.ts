import { useCallback, useRef } from 'react'
import type { RaceAction } from '../../state/regatta.ts'

/** Names what each control does as a command of the race, so that it can be written down. */
export const useRaceCommands = () => {
  const action = useRef<RaceAction | undefined>(undefined)
  /** Wraps a control: while it runs, `current` tells which command it is. */
  const asRaceAction = useCallback(
    <A extends unknown[]>(name: (...args: A) => RaceAction, run: (...args: A) => void) =>
      (...args: A) => {
        action.current = name(...args)
        try {
          run(...args)
        } finally {
          action.current = undefined
        }
      },
    [],
  )
  const current = useCallback(() => action.current, [])
  return { asRaceAction, current }
}
