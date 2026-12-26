import { raceName } from '../src/data/raceNames.ts'
import { RACE_TRIES } from '../src/data/regatta.ts'
import { weekEnd, weekOf } from '../src/engine/regatta.ts'
import type { ApiError, Joined, RaceTaken } from '../src/net/regattaApi.ts'
import { judgeRace, readJournal } from '../src/state/raceCheck.ts'
import {
  addGuest,
  addRace,
  guestBy,
  readTable,
  removeGuest,
  scoreOf,
  type Database,
  type Guest,
} from './db.ts'

/** Lets a caller through or not; Cloudflare counts them, and nothing about them is kept. */
type RateLimit = { limit: (options: { key: string }) => Promise<{ success: boolean }> }

export type Env = { DB: Database; JOINING?: RateLimit; RACING?: RateLimit }

/** A race that ran past the week's last midnight may still be sent for so long. */
const GRACE_MS = 60 * 60 * 1000
/** Room for the longest journal there may be. */
const MAX_BODY = 200_000

const HEADERS = {
  // The game runs on the web page and inside the phone apps; the secret travels in a header, never in a cookie.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
}

const STATUS: Record<ApiError, number> = {
  'bad-request': 400,
  'bad-name': 422,
  'not-joined': 401,
  'too-many': 429,
  'wrong-week': 409,
  'not-allowed': 422,
  'not-found': 404,
  server: 500,
}

const answer = (body: unknown, status = 200): Response =>
  Response.json(body, { status, headers: HEADERS })

const refuse = (error: ApiError): Response => answer({ error }, STATUS[error])

const hashOf = async (token: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

const newToken = (): string =>
  [...crypto.getRandomValues(new Uint8Array(32))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')

const guestOf = async (request: Request, db: Database): Promise<Guest | null> => {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1]
  return token ? guestBy(db, await hashOf(token)) : null
}

const bodyOf = async (request: Request): Promise<Record<string, unknown> | undefined> => {
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY) return undefined
  const text = await request.text()
  if (text.length > MAX_BODY) return undefined
  try {
    const body: unknown = JSON.parse(text)
    return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

const isAllowed = async (limit: RateLimit | undefined, key: string): Promise<boolean> =>
  !limit || (await limit.limit({ key })).success

const isOpen = (week: number, now: number): boolean =>
  week === weekOf(now) || (week === weekOf(now) - 1 && now < weekEnd(week) + GRACE_MS)

const join = async (request: Request, { DB, JOINING }: Env, now: number): Promise<Response> => {
  if (!(await isAllowed(JOINING, request.headers.get('CF-Connecting-IP') ?? 'unknown')))
    return refuse('too-many')
  const body = await bodyOf(request)
  if (!body) return refuse('bad-request')
  const name = raceName(body.name)
  if (!name) return refuse('bad-name')
  const token = newToken()
  await addGuest(DB, { id: crypto.randomUUID(), name }, await hashOf(token), now)
  return answer({ token, name } satisfies Joined, 201)
}

const enterRace = async (request: Request, { DB, RACING }: Env, now: number): Promise<Response> => {
  const guest = await guestOf(request, DB)
  if (!guest) return refuse('not-joined')
  if (!(await isAllowed(RACING, guest.id))) return refuse('too-many')
  const body = await bodyOf(request)
  const { week, attempt } = body ?? {}
  if (typeof week !== 'number' || typeof attempt !== 'number') return refuse('bad-request')
  if (!Number.isInteger(attempt) || attempt < 1 || attempt > RACE_TRIES) return refuse('bad-request')
  if (!isOpen(week, now)) return refuse('wrong-week')
  const known = await scoreOf(DB, week, guest.id, attempt)
  if (known === undefined) {
    const journal = readJournal(body?.journal)
    if (!journal) return refuse('bad-request')
    const result = judgeRace(week, journal)
    if (!result) return refuse('not-allowed')
    await addRace(DB, { week, guestId: guest.id, attempt, journal, now, ...result })
  }
  // Read back, not remembered: another window may have sent this try first.
  const score = known ?? (await scoreOf(DB, week, guest.id, attempt)) ?? 0
  const table = await readTable(DB, week, guest.id)
  return answer({ score, table } satisfies RaceTaken)
}

const route = async (request: Request, env: Env, now: number): Promise<Response> => {
  const { pathname, searchParams } = new URL(request.url)
  switch (`${request.method} ${pathname}`) {
    case 'POST /guests':
      return join(request, env, now)
    case 'DELETE /guests/me': {
      const guest = await guestOf(request, env.DB)
      if (!guest) return refuse('not-joined')
      await removeGuest(env.DB, guest.id)
      return answer({})
    }
    case 'POST /races':
      return enterRace(request, env, now)
    case 'GET /table': {
      const week = Number(searchParams.get('week') ?? weekOf(now))
      if (!Number.isInteger(week)) return refuse('bad-request')
      const guest = await guestOf(request, env.DB)
      return answer(await readTable(env.DB, week, guest?.id))
    }
    default:
      return refuse('not-found')
  }
}

export const handle = async (request: Request, env: Env, now: number): Promise<Response> => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS })
  try {
    return await route(request, env, now)
  } catch (error) {
    console.error(error)
    return refuse('server')
  }
}

export default { fetch: (request: Request, env: Env) => handle(request, env, Date.now()) }
