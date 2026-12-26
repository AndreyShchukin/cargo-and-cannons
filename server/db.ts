import type { SharedTable, TableRow } from '../src/net/regattaApi.ts'
import type { RaceResult } from '../src/state/raceCheck.ts'

/** The part of Cloudflare's D1 the regatta uses; the tests hand in SQLite behind the same face. */
export type Database = { prepare: (sql: string) => Statement }
export type Statement = {
  bind: (...values: (string | number)[]) => Statement
  first: <Row>() => Promise<Row | null>
  all: <Row>() => Promise<{ results: Row[] }>
  run: () => Promise<unknown>
}

export type Guest = { id: string; name: string }

export const addGuest = (
  db: Database,
  { id, name }: Guest,
  tokenHash: string,
  now: number,
): Promise<unknown> =>
  db
    .prepare('INSERT INTO guests (id, token_hash, name, joined_at) VALUES (?, ?, ?, ?)')
    .bind(id, tokenHash, name, now)
    .run()

export const guestBy = (db: Database, tokenHash: string): Promise<Guest | null> =>
  db.prepare('SELECT id, name FROM guests WHERE token_hash = ?').bind(tokenHash).first<Guest>()

/** The captain leaves the table with everything ever sent. */
export const removeGuest = async (db: Database, id: string): Promise<void> => {
  await db.prepare('DELETE FROM races WHERE guest_id = ?').bind(id).run()
  await db.prepare('DELETE FROM guests WHERE id = ?').bind(id).run()
}

export const scoreOf = async (
  db: Database,
  week: number,
  guestId: string,
  attempt: number,
): Promise<number | undefined> => {
  const row = await db
    .prepare('SELECT score FROM races WHERE week = ? AND guest_id = ? AND attempt = ?')
    .bind(week, guestId, attempt)
    .first<{ score: number }>()
  return row?.score
}

type Entry = RaceResult & { week: number; guestId: string; attempt: number; journal: unknown; now: number }

/** The first race sent under a number stands; the same one sent again changes nothing. */
export const addRace = (
  db: Database,
  { week, guestId, attempt, score, wealth, journal, now }: Entry,
): Promise<unknown> =>
  db
    .prepare(
      `INSERT OR IGNORE INTO races (week, guest_id, attempt, score, wealth, journal, sent_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(week, guestId, attempt, score, JSON.stringify(wealth), JSON.stringify(journal), now)
    .run()

/** Each captain's best race of the week, in order; of two alike, the one sent earlier. */
const PLACES = `
  WITH best AS (
    SELECT guest_id, attempt, score, sent_at,
      ROW_NUMBER() OVER (PARTITION BY guest_id ORDER BY score DESC, sent_at, attempt) AS nth
    FROM races WHERE week = ?1
  ), places AS (
    SELECT guest_id, attempt, score,
      ROW_NUMBER() OVER (ORDER BY score DESC, sent_at, guest_id) AS place,
      COUNT(*) OVER () AS total
    FROM best WHERE nth = 1
  )`

type PlaceRow = {
  guest_id: string
  attempt: number
  score: number
  place: number
  total: number
  name: string
}

const LEADERS = 3

/** The week's table as `guestId` sees it: the leaders, and the asker among the nearest rivals. */
export const readTable = async (
  db: Database,
  week: number,
  guestId = '',
): Promise<SharedTable> => {
  const { results } = await db
    .prepare(
      `${PLACES}
       SELECT places.*, guests.name FROM places JOIN guests ON guests.id = places.guest_id
       WHERE place <= ${LEADERS}
         OR ABS(place - (SELECT place FROM places WHERE guest_id = ?2)) <= 1
       ORDER BY place`,
    )
    .bind(week, guestId)
    .all<PlaceRow>()
  const rows = results.map(
    ({ guest_id, place, name, score }): TableRow => ({
      place,
      name,
      score,
      ...(guest_id === guestId && { isMine: true as const }),
    }),
  )
  const [first] = results
  if (!first) return { week, total: 0, rows }
  const race = await db
    .prepare('SELECT wealth FROM races WHERE week = ? AND guest_id = ? AND attempt = ?')
    .bind(week, first.guest_id, first.attempt)
    .first<{ wealth: string }>()
  return {
    week,
    total: first.total,
    rows,
    ...(race && {
      leader: {
        name: first.name,
        wealth: JSON.parse(race.wealth) as number[],
        ...(first.guest_id === guestId && { isMine: true as const }),
      },
    }),
  }
}
