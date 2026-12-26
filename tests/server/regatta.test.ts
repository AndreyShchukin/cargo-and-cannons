import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Database, Statement } from '../../server/db.ts'
import { handle, type Env } from '../../server/regatta.ts'
import { raceName } from '../../src/data/raceNames.ts'
import { weekEnd, weekOf } from '../../src/engine/regatta.ts'
import { createRegattaClient, keepGuest, readGuest } from '../../src/net/regattaClient.ts'
import { dropGuest, syncRegatta } from '../../src/net/regattaSync.ts'
import { judgeRace, MAX_JOURNAL, readJournal } from '../../src/state/raceCheck.ts'
import { createRace, raceStep, wealthOf, type RaceAction } from '../../src/state/regatta.ts'
import { readBook, saveRace } from '../../src/state/regattaBook.ts'
import type { SaveStorage } from '../../src/state/save.ts'

const WEEK = 2973
const NOW = weekEnd(WEEK) - 24 * 60 * 60 * 1000
const SCHEMA = readFileSync(
  new URL('../../server/migrations/0001_regatta.sql', import.meta.url),
  'utf8',
)

/** SQLite in memory behind the face of Cloudflare's D1. */
const database = (): Database => {
  const db = new DatabaseSync(':memory:')
  db.exec(SCHEMA)
  const statement = (sql: string, values: (string | number)[] = []): Statement => ({
    bind: (...given) => statement(sql, given),
    first: async <Row>() => (db.prepare(sql).get(...values) as Row | undefined) ?? null,
    all: async <Row>() => ({ results: db.prepare(sql).all(...values) as Row[] }),
    run: async () => db.prepare(sql).run(...values),
  })
  return { prepare: (sql) => statement(sql) }
}

const memory = (): SaveStorage => {
  const items = new Map<string, string>()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }
}

let env: Env
let now: number
beforeEach(() => {
  env = { DB: database() }
  now = NOW
})

const client = () =>
  createRegattaClient('https://regatta.test/', (input, init) =>
    handle(new Request(input, init), env, now),
  )

const GOLD = wealthOf(createRace(WEEK))

/** A race that waits some days, so that wages and upkeep tell the scores apart. */
const waiting = (days: number): RaceAction[] => [
  ...Array.from({ length: days }, () => ({ kind: 'wait' as const })),
  { kind: 'finish' },
]

const joined = async (name: string): Promise<string> => {
  const reply = await client().join(name)
  if (!reply.ok) throw new Error(reply.error)
  return reply.value.token
}

describe('a journal from a stranger', () => {
  it.each([
    ['not a list', { kind: 'finish' }],
    ['nothing', []],
    ['too much', Array.from({ length: MAX_JOURNAL + 1 }, () => ({ kind: 'wait' }))],
    ['an unknown command', [{ kind: 'gift' }]],
    ['a sale of less than nothing', [{ kind: 'sell', goodId: 'grain', quantity: -5 }]],
    ['half a lot', [{ kind: 'buy', goodId: 'grain', quantity: 0.5 }]],
    ['no such good', [{ kind: 'buy', goodId: '__proto__', quantity: 1 }]],
    ['no such port', [{ kind: 'steer', destination: { kind: 'port', portId: 'x' }, hour: 0 }]],
    ['a time out of the day', [{ kind: 'anchor', hour: 1.5 }]],
    ['a place off the globe', [{ kind: 'steer', destination: { kind: 'sea', at: { lat: 99, lon: 0 } }, hour: 0 }]],
  ])('is refused with %s in it', (_, journal) => {
    expect(readJournal(journal)).toBeUndefined()
  })

  it('keeps only what a command is made of', () => {
    expect(readJournal([{ kind: 'buy', goodId: 'grain', quantity: 2, gold: 9 }])).toEqual([
      { kind: 'buy', goodId: 'grain', quantity: 2 },
    ])
  })
})

describe('the judge', () => {
  it('comes to the score the game showed, with the other ships left out', () => {
    const journal: RaceAction[] = [
      { kind: 'buy', goodId: 'grain', quantity: 5 },
      { kind: 'steer', destination: { kind: 'port', portId: 'gdansk' }, hour: 0.25 },
      ...Array.from({ length: 12 }, () => ({ kind: 'sail' as const })),
    ]
    let state = createRace(WEEK)
    const sailed: RaceAction[] = []
    for (const action of [...journal, { kind: 'finish' } as const]) {
      const next = raceStep(state, action)
      if (!next) continue
      state = next
      sailed.push(action)
    }
    expect(sailed.length).toBeGreaterThan(4)
    expect(judgeRace(WEEK, sailed)).toEqual({
      score: wealthOf(state),
      wealth: state.regatta?.wealth,
    })
  })

  it('takes neither an unfinished race nor a forbidden command', () => {
    expect(judgeRace(WEEK, [{ kind: 'wait' }])).toBeUndefined()
    expect(
      judgeRace(WEEK, [{ kind: 'buy', goodId: 'grain', quantity: 9000 }, { kind: 'finish' }]),
    ).toBeUndefined()
    expect(judgeRace(WEEK, [{ kind: 'finish' }, { kind: 'finish' }])).toBeUndefined()
  })
})

describe('names in the table', () => {
  it.each(['Андрій Корсак', 'Луїш Перейра', 'O’Neill', 'Ян', 'Стребляк', 'Dickens'])('takes %s', (name) => {
    expect(raceName(`  ${name} `)).toBe(name)
  })
  it.each(['', 'Я', 'x'.repeat(25), '<b>Ян</b>', 'www.site', '12345', 'Х у й', 'Сука', 'Fuck off', 7])(
    'refuses %s',
    (name) => {
      expect(raceName(name === 'www.site' ? 'www.site/1' : name)).toBeUndefined()
    },
  )
})

describe('the shared table', () => {
  it('takes a race, counts the score itself and shows the place', async () => {
    const token = await joined('Ян')
    const reply = await client().send(token, { week: WEEK, attempt: 1, journal: waiting(0) })
    expect(reply).toMatchObject({
      ok: true,
      value: {
        score: GOLD,
        table: { total: 1, rows: [{ place: 1, name: 'Ян', score: GOLD, isMine: true }], leader: { isMine: true } },
      },
    })
  })

  it('shows the first three and the neighbours, by each captain’s best race', async () => {
    const names = ['Ада', 'Боян', 'Віра', 'Гнат', 'Дана', 'Ерік', 'Жан', 'Зоя']
    const tokens: string[] = []
    for (const [i, name] of names.entries()) {
      const token = await joined(name)
      tokens.push(token)
      await client().send(token, { week: WEEK, attempt: 1, journal: waiting(i * 3) })
      await client().send(token, { week: WEEK, attempt: 2, journal: waiting(40) })
    }
    const seen = async (token?: string) => {
      const reply = await client().table(WEEK, token)
      if (!reply.ok) throw new Error(reply.error)
      return reply.value
    }
    const table = await seen(tokens[6])
    expect(table.total).toBe(8)
    expect(table.rows.map(({ place, name }) => `${place} ${name}`)).toEqual([
      '1 Ада', '2 Боян', '3 Віра', '6 Ерік', '7 Жан', '8 Зоя',
    ])
    expect(table.rows.filter(({ isMine }) => isMine).map(({ name }) => name)).toEqual(['Жан'])
    expect(table.leader?.name).toBe('Ада')
    expect((await seen()).rows).toHaveLength(3)
    expect(JSON.stringify(table)).not.toContain('journal')
  })

  it('keeps the first race sent under a number', async () => {
    const token = await joined('Ян')
    await client().send(token, { week: WEEK, attempt: 1, journal: waiting(20) })
    const again = await client().send(token, { week: WEEK, attempt: 1, journal: waiting(0) })
    expect(again.ok && again.value.score).toBeLessThan(GOLD)
  })

  it('refuses strangers, other weeks, a fourth try and broken rules', async () => {
    const token = await joined('Ян')
    const send = (race: object, by = token) =>
      client().send(by, { week: WEEK, attempt: 1, journal: waiting(0), ...race })
    expect(await send({}, 'f'.repeat(64))).toEqual({ ok: false, error: 'not-joined' })
    expect(await send({ week: WEEK + 1 })).toEqual({ ok: false, error: 'wrong-week' })
    expect(await send({ week: WEEK - 1 })).toEqual({ ok: false, error: 'wrong-week' })
    expect(await send({ attempt: 4 })).toEqual({ ok: false, error: 'bad-request' })
    expect(await send({ journal: [{ kind: 'wait' }] })).toEqual({ ok: false, error: 'not-allowed' })
    now = weekEnd(WEEK) + 30 * 60 * 1000
    expect(weekOf(now)).toBe(WEEK + 1)
    expect((await send({})).ok).toBe(true)
    now = weekEnd(WEEK) + 2 * 60 * 60 * 1000
    expect(await send({ attempt: 2 })).toEqual({ ok: false, error: 'wrong-week' })
  })

  it('forgets a captain who leaves', async () => {
    const token = await joined('Ян')
    await client().send(token, { week: WEEK, attempt: 1, journal: waiting(0) })
    expect((await client().leave(token)).ok).toBe(true)
    expect(await client().table(WEEK, token)).toMatchObject({ ok: true, value: { total: 0, rows: [] } })
    expect(await client().leave(token)).toEqual({ ok: false, error: 'not-joined' })
  })

  it('turns away names that will not do and too many at once', async () => {
    expect(await client().join('Сука')).toEqual({ ok: false, error: 'bad-name' })
    env = { ...env, JOINING: { limit: async () => ({ success: false }) } }
    expect(await client().join('Ян')).toEqual({ ok: false, error: 'too-many' })
  })

  it('answers a broken body and an unknown address without falling', async () => {
    const ask = (path: string, body: string) =>
      handle(new Request(`https://regatta.test${path}`, { method: 'POST', body }), env, now)
    expect((await ask('/guests', '{')).status).toBe(400)
    expect((await ask('/guests', 'x'.repeat(300_000))).status).toBe(400)
    expect((await ask('/admin', '{}')).status).toBe(404)
  })
})

describe('sending from the game', () => {
  const finished = (attempt: number) => {
    const over = raceStep(createRace(WEEK, attempt), { kind: 'finish' })
    if (!over) throw new Error('a race can always be ended')
    return over
  }

  it('sends the races finished before joining, each once', async () => {
    const storage = memory()
    saveRace(storage, finished(1))
    saveRace(storage, finished(2))
    expect(await syncRegatta(client(), storage, WEEK)).toMatchObject({ ok: true, table: { total: 0 } })
    keepGuest(storage, { token: await joined('Ян'), name: 'Ян' })
    expect(await syncRegatta(client(), storage, WEEK)).toMatchObject({ ok: true, table: { total: 1 } })
    expect(readBook(storage, WEEK).attempts.map(({ sent }) => sent)).toEqual(['taken', 'taken'])
    // The finished race may be written once more by its own window; the mark must stand.
    saveRace(storage, finished(2))
    expect(readBook(storage, WEEK).attempts.map(({ sent }) => sent)).toEqual(['taken', 'taken'])
  })

  it('sends the races anew when the captain leaves and joins again', async () => {
    const storage = memory()
    saveRace(storage, finished(1))
    const token = await joined('Ян')
    keepGuest(storage, { token, name: 'Ян' })
    await syncRegatta(client(), storage, WEEK)
    await client().leave(token)
    dropGuest(storage, WEEK)
    keepGuest(storage, { token: await joined('Томе'), name: 'Томе' })
    expect(await syncRegatta(client(), storage, WEEK)).toMatchObject({
      ok: true,
      table: { total: 1, rows: [{ name: 'Томе', isMine: true }] },
    })
  })

  it('waits for a connection, and forgets a pass the server does not know', async () => {
    const storage = memory()
    saveRace(storage, finished(1))
    keepGuest(storage, { token: 'f'.repeat(64), name: 'Ян' })
    const broken = createRegattaClient('https://regatta.test', () => Promise.reject(new Error('no net')))
    expect(await syncRegatta(broken, storage, WEEK)).toEqual({ ok: false, error: 'offline' })
    expect(readGuest(storage)?.name).toBe('Ян')
    expect(await syncRegatta(client(), storage, WEEK)).toEqual({ ok: false, error: 'not-joined' })
    expect(readGuest(storage)).toBeUndefined()
    expect(readBook(storage, WEEK).attempts[0]?.sent).toBeUndefined()
  })
})
