import type { SaveStorage } from '../state/save.ts'
import type { ApiError, Joined, RaceEntry, RaceTaken, SharedTable } from './regattaApi.ts'

/** The captain's pass to the shared table. */
export const GUEST_KEY = 'cargo-and-cannons/regatta-guest'

export type Reply<T> = { ok: true; value: T } | { ok: false; error: ApiError | 'offline' }

export type RegattaClient = {
  join: (name: string) => Promise<Reply<Joined>>
  leave: (token: string) => Promise<Reply<unknown>>
  send: (token: string, race: RaceEntry) => Promise<Reply<RaceTaken>>
  table: (week: number, token?: string) => Promise<Reply<SharedTable>>
}

/** Longer than the server takes to sail a race again, shorter than patience. */
const TIMEOUT_MS = 20_000

export const createRegattaClient = (
  address: string,
  call: typeof fetch = (...args) => fetch(...args),
): RegattaClient => {
  const base = address.replace(/\/+$/, '')
  const ask = async <T>(
    method: string,
    path: string,
    { token, body }: { token?: string | undefined; body?: unknown } = {},
  ): Promise<Reply<T>> => {
    try {
      const response = await call(`${base}${path}`, {
        method,
        headers: {
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      const answer = (await response.json()) as T & { error?: ApiError }
      return response.ok
        ? { ok: true, value: answer }
        : { ok: false, error: answer.error ?? 'server' }
    } catch {
      return { ok: false, error: 'offline' }
    }
  }
  return {
    join: (name) => ask('POST', '/guests', { body: { name } }),
    leave: (token) => ask('DELETE', '/guests/me', { token }),
    send: (token, race) => ask('POST', '/races', { token, body: race }),
    table: (week, token) => ask('GET', `/table?week=${week}`, { token }),
  }
}

/** The shared table's address is set when the site is built; without one the regatta stays the captain's own. */
const ADDRESS: string | undefined = import.meta.env.VITE_REGATTA_URL

export const regattaClient = ADDRESS ? createRegattaClient(ADDRESS) : undefined

export const readGuest = (storage: SaveStorage | undefined): Joined | undefined => {
  try {
    const guest = JSON.parse(storage?.getItem(GUEST_KEY) ?? 'null') as Partial<Joined> | null
    return typeof guest?.token === 'string' && typeof guest.name === 'string'
      ? { token: guest.token, name: guest.name }
      : undefined
  } catch {
    return undefined
  }
}

export const keepGuest = (storage: SaveStorage | undefined, guest: Joined | undefined): void => {
  try {
    if (guest) storage?.setItem(GUEST_KEY, JSON.stringify(guest))
    else storage?.removeItem(GUEST_KEY)
  } catch {
    // The captain will be asked for a name again next time.
  }
}
