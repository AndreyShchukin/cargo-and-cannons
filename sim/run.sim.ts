import { it } from 'vitest'
import { play, type Policy } from './bot.ts'
const SEEDS = Number(process.env.SEEDS ?? 20)
const DAYS = Number(process.env.DAYS ?? 365)
const base: Policy = {
  name: 'trader',
  pirates: 'flee',
  tactic: 'manoeuvre-volley',
  upgrade: false,
  cannons: 0,
  officers: false,
  workshops: [],
}
const POLICIES: Policy[] = JSON.parse(process.env.POL ?? 'null') ?? [
  { ...base, name: 'trader-noupgrade' },
  { ...base, name: 'trader-upgrade', upgrade: true },
]
const pct = (xs: number[], q: number) => {
  const a = [...xs].sort((x, y) => x - y)
  return a[Math.min(a.length - 1, Math.floor(q * a.length))]!
}
it('run', () => {
  for (const pp of POLICIES) {
    const p = { ...base, ...pp }
    const runs = Array.from({ length: SEEDS }, (_, i) => play(i + 1, p, DAYS))
    const days = runs[0]!.stats.netWorth.map((n) => n.day)
    console.log(`\n=== ${p.name}  (${SEEDS} seeds, ${DAYS} days)`)
    console.log('net worth by day (p10 / median / p90):')
    for (const [i, d] of days.entries()) {
      const v = runs.map((r) => r.stats.netWorth[i]?.value ?? 0)
      console.log(
        `  day ${String(d).padStart(3)}: ${pct(v, 0.1)} / ${pct(v, 0.5)} / ${pct(v, 0.9)}`,
      )
    }
    const avg = (f: (r: (typeof runs)[0]) => number) =>
      Math.round((runs.reduce((a, r) => a + f(r), 0) / runs.length) * 10) / 10
    console.log(
      'avg seaDays',
      avg((r) => r.stats.seaDays),
      'voyages',
      avg((r) => r.stats.voyages),
      'waitDays',
      avg((r) => r.stats.waitDays),
    )
    console.log(
      'avg encounters',
      avg((r) => r.stats.encounters),
      'fled',
      avg((r) => r.stats.fled),
      'fleeFailed',
      avg((r) => r.stats.fleeFailed),
      'paid',
      avg((r) => r.stats.paid),
      'paidGold',
      avg((r) => r.stats.paidGold),
    )
    const b: Record<string, number> = {}
    for (const r of runs)
      for (const [k, v] of Object.entries(r.stats.battles)) b[k] = (b[k] ?? 0) + v
    console.log('battles total', JSON.stringify(b))
    console.log(
      'avg storms',
      avg((r) => r.stats.storms),
      'wrecks',
      avg((r) => r.stats.wrecks),
      'sick',
      avg((r) => r.stats.sickness),
      'fair',
      avg((r) => r.stats.fairWind),
    )
    console.log(
      'avg tradeProfit',
      avg((r) => r.stats.tradeProfit),
      'workshopProfit',
      avg((r) => r.stats.workshopProfit),
      'repair',
      avg((r) => r.stats.repairSpent),
      'wages+upkeep',
      avg((r) => r.stats.wagesAndUpkeep),
    )
    console.log('broke runs', runs.filter((r) => r.stats.broke).length)
    const ships: Record<string, number[]> = {}
    for (const r of runs) for (const sh of r.stats.ships) (ships[sh.type] ??= []).push(sh.day)
    for (const [t, ds] of Object.entries(ships))
      console.log(
        `  ship ${t}: bought in ${ds.length} runs, median day ${pct(ds, 0.5)} (min ${Math.min(...ds)})`,
      )
    const ws: Record<string, number[]> = {}
    for (const r of runs) for (const w of r.stats.workshopsBought) (ws[w.id] ??= []).push(w.day)
    for (const [t, ds] of Object.entries(ws))
      console.log(`  workshop ${t}: ${ds.length} runs, median day ${pct(ds, 0.5)}`)
    const routes: Record<string, number> = {}
    for (const r of runs)
      for (const [k, v] of Object.entries(r.stats.routeCount)) routes[k] = (routes[k] ?? 0) + v
    console.log(
      'top routes',
      Object.entries(routes)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([k, v]) => `${k}:${v}`)
        .join(' '),
    )
    const goods: Record<string, number> = {}
    for (const r of runs)
      for (const [k, v] of Object.entries(r.stats.goodCount)) goods[k] = (goods[k] ?? 0) + v
    console.log(
      'top cargo',
      Object.entries(goods)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([k, v]) => `${k}:${v}`)
        .join(' '),
    )
    const ends = runs.map((r) => r.state)
    console.log(
      'final ships',
      JSON.stringify(
        ends.reduce(
          (a: Record<string, number>, s) => ((a[s.ship.type] = (a[s.ship.type] ?? 0) + 1), a),
          {},
        ),
      ),
    )
  }
})
