import { NPCS, escortsOf, type NpcKind, type NpcSpec } from '../../data/fleet.ts'
import { capitalized } from './fleetView.ts'
import { GOODS } from '../../data/goods.ts'
import { PORT_FROM } from '../../data/ports.ts'
import type { NpcShip } from '../../engine/fleet.ts'

const KIND_TITLE = {
  trader: 'Купець',
  pirate: 'Пірати',
  navy: 'Військовий корабель',
} as const satisfies Record<NpcKind, string>

/** «Іде до Генуї», «Полюють на купців у цих водах». */
const errandOf = (ship: NpcShip): string => {
  const spec: NpcSpec = NPCS[ship.id]
  if (ship.chase?.arrest)
    return `Ескадра йде тебе затримати! З ним ${escortsOf(ship.id)
      .map(({ name }) => name)
      .join(' і ')}.`
  if (ship.chase) return 'Женеться за тобою!'
  if (spec.kind === 'pirate') return `${capitalized(spec.crew)} полюють на купців у цих водах.`
  const bound = ship.course && ship.port ? PORT_FROM[ship.port].replace(/^з /, 'до ') : undefined
  if (spec.schedule && bound) {
    return ship.freight
      ? `Срібний флот везе ${GOODS[ship.freight].name.toLowerCase()} ${bound}.`
      : `Срібний флот іде ${bound}.`
  }
  if (spec.kind === 'navy') return `${capitalized(spec.crew)} вартує свої води.`
  if (!bound) return 'Стоїть, чекає вітру.'
  return `Іде ${bound}.`
}

/** Who another ship is, in a chart note beside her. */
export const NpcTooltip = ({ ship }: { ship: NpcShip }) => (
  <div className="rounded-md bg-[#f4e9cc] p-1 font-serif text-stone-800 shadow-xl shadow-black/40 ring-1 ring-amber-950/60">
    <div className="rounded-sm border border-amber-900/50 px-3 pt-1.5 pb-2">
      <p className="text-xs tracking-wide text-amber-900 uppercase">
        {KIND_TITLE[NPCS[ship.id].kind]}
      </p>
      <p className="text-base leading-tight font-bold text-stone-900">
        {capitalized(NPCS[ship.id].name)}
      </p>
      <p className="mt-1 text-sm text-stone-700 italic">{errandOf(ship)}</p>
      <p className="mt-1 text-xs text-stone-500">Клікни, щоб напасти.</p>
    </div>
  </div>
)
