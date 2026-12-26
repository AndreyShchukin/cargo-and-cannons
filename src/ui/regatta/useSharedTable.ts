import { useCallback, useEffect, useRef, useState } from 'react'
import type { ApiError, SharedTable } from '../../net/regattaApi.ts'
import { keepGuest, readGuest, regattaClient } from '../../net/regattaClient.ts'
import { dropGuest, syncRegatta } from '../../net/regattaSync.ts'
import { browserStorage } from '../../state/save.ts'

export type SharedView = {
  /** The name the captain stands under; undefined before joining. */
  name: string | undefined
  table: SharedTable | undefined
  isBusy: boolean
  error: ApiError | 'offline' | undefined
  join: (name: string) => Promise<void>
  leave: () => Promise<void>
  retry: () => void
}

/** The shared table of the week; undefined where the game is built without a server. */
export const useSharedTable = (week: number): SharedView | undefined => {
  const [name, setName] = useState(() => readGuest(browserStorage())?.name)
  const [table, setTable] = useState<SharedTable | undefined>(undefined)
  const [error, setError] = useState<SharedView['error']>(undefined)
  const [isBusy, setBusy] = useState(regattaClient !== undefined)
  const isGone = useRef(false)

  const sync = useCallback(async () => {
    if (!regattaClient) return
    const reply = await syncRegatta(regattaClient, browserStorage(), week)
    if (isGone.current) return
    if (reply.ok) setTable(reply.table)
    setError(reply.ok ? undefined : reply.error)
    setName(readGuest(browserStorage())?.name)
    setBusy(false)
  }, [week])

  useEffect(() => {
    isGone.current = false
    // A race that has just ended is written into the book right after this; it must be there to be sent.
    const soon = setTimeout(() => void sync())
    return () => {
      clearTimeout(soon)
      isGone.current = true
    }
  }, [sync])

  if (!regattaClient) return undefined
  const client = regattaClient
  return {
    name,
    table,
    isBusy,
    error,
    join: async (wanted) => {
      setBusy(true)
      const reply = await client.join(wanted)
      if (reply.ok) {
        keepGuest(browserStorage(), reply.value)
        await sync()
        return
      }
      setError(reply.error)
      setBusy(false)
    },
    leave: async () => {
      const guest = readGuest(browserStorage())
      if (!guest) return
      setBusy(true)
      const reply = await client.leave(guest.token)
      if (reply.ok || reply.error === 'not-joined') {
        dropGuest(browserStorage(), week)
        await sync()
        return
      }
      setError(reply.error)
      setBusy(false)
    },
    retry: () => {
      setBusy(true)
      void sync()
    },
  }
}
