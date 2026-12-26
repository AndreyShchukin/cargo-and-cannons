import { forgetSent, markSent, readBook, unsent } from '../state/regattaBook.ts'
import type { SaveStorage } from '../state/save.ts'
import type { ApiError, SharedTable } from './regattaApi.ts'
import { keepGuest, readGuest, type RegattaClient } from './regattaClient.ts'

export type Synced =
  | { ok: true; table: SharedTable }
  | { ok: false; error: ApiError | 'offline' }

/** Answers after which the same race would be refused again. */
const FINAL: readonly (ApiError | 'offline')[] = ['bad-request', 'not-allowed', 'wrong-week']

/** The game forgets its pass and which races the table had under it. */
export const dropGuest = (storage: SaveStorage | undefined, week: number): void => {
  keepGuest(storage, undefined)
  forgetSent(storage, week)
}

/**
 * Sends every finished race of the week the table has not heard of, then reads
 * the table. Whatever fails for want of a connection waits for the next time.
 */
export const syncRegatta = async (
  client: RegattaClient,
  storage: SaveStorage | undefined,
  week: number,
): Promise<Synced> => {
  const guest = readGuest(storage)
  if (guest) {
    for (const { attempt, journal } of unsent(readBook(storage, week))) {
      const reply = await client.send(guest.token, { week, attempt, journal: journal ?? [] })
      if (reply.ok) markSent(storage, week, attempt, 'taken')
      else if (FINAL.includes(reply.error)) markSent(storage, week, attempt, 'refused')
      else {
        // The server no longer knows this captain: a new name is asked for.
        if (reply.error === 'not-joined') dropGuest(storage, week)
        return { ok: false, error: reply.error }
      }
    }
  }
  const reply = await client.table(week, guest?.token)
  return reply.ok ? { ok: true, table: reply.value } : reply
}
