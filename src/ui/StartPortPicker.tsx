import type { ReactNode } from 'react'
import { hasBank } from '../data/bank.ts'
import { GOODS, type GoodId } from '../data/goods.ts'
import { STARTING_SHIP_SPEED } from '../data/player.ts'
import { BIG_MARKETS, PORTS, type Port, type PortId } from '../data/ports.ts'
import { SHIP_TYPES, SHIPYARD_TYPES } from '../data/ships.ts'
import {
  START_REGION_IDS,
  START_REGIONS,
  startRegionOf,
  type StartRegion,
} from '../data/startRegions.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { barrelPrice, CHEAP_FOOD_PORTS } from '../data/supplies.ts'
import { daysFromIsland } from '../engine/firstCourse.ts'
import { nearestPorts } from '../engine/passengers.ts'
import { travelDays } from '../engine/travel.ts'
import { PORT_STORIES } from './encyclopedia/portStories.ts'
import { formatDays, formatDucats } from './format.ts'
import { GoodIcon } from './GoodIcon.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { PortVignette } from './PortVignette.tsx'

const NEIGHBOURS_SHOWN = 3

const choiceLook = (isChosen: boolean) =>
  `rounded border transition-colors ${
    isChosen
      ? 'border-amber-900 bg-amber-900/15 shadow-inner'
      : 'border-amber-900/30 bg-[#fbf5e4]/60 hover:bg-[#fbf5e4]'
  }`

/** Whose port it is; Genoa and Venice rule themselves, so their name is not said twice. */
const rulerOf = (portId: PortId): string => {
  const { name } = STATES[PORT_STATE[portId]]
  return name === PORTS[portId].name ? 'Власна республіка' : name
}

/** «Генуя (3 дні)», kept whole when the line wraps. */
const passageTo = (portId: PortId, miles: number): string =>
  `${PORTS[portId].name} (${formatDays(travelDays(miles, STARTING_SHIP_SPEED))})`.replaceAll(
    ' ',
    '\u00a0',
  )

const STEP_TITLE = 'mb-2 text-xs tracking-wide text-stone-500 uppercase'

type StartPortPickerProps = { chosen: PortId; onChoose: (portId: PortId) => void }

/** Where the first voyage from the island goes: the waters, then a port in them, with what it is like. */
export const StartPortPicker = ({ chosen, onChoose }: StartPortPickerProps) => {
  const regionId = startRegionOf(chosen)
  const region: StartRegion = START_REGIONS[regionId]
  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className={STEP_TITLE}>Куди пливти</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {START_REGION_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === regionId}
              onClick={() => {
                if (id !== regionId) onChoose(START_REGIONS[id].ports[0])
              }}
              className={`${choiceLook(id === regionId)} min-h-11 px-2 py-2 font-serif text-[15px] leading-tight font-bold whitespace-nowrap text-stone-900`}
            >
              {START_REGIONS[id].name}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-stone-600">{region.about}</p>
      </fieldset>
      <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <fieldset className="min-w-0">
          <legend className={STEP_TITLE}>Порт</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
            {region.ports.map((portId) => (
              <PortChoice
                key={portId}
                portId={portId}
                isChosen={portId === chosen}
                onChoose={() => onChoose(portId)}
              />
            ))}
          </div>
        </fieldset>
        <PortCard portId={chosen} />
      </div>
    </div>
  )
}

const StateArms = ({ portId }: { portId: PortId }) => (
  <svg viewBox="-12 -13 24 26" className="h-8 w-7 shrink-0 sm:h-9 sm:w-8" aria-hidden="true">
    <CoatOfArms stateId={PORT_STATE[portId]} x={0} y={0} size={24} />
  </svg>
)

type PortChoiceProps = { portId: PortId; isChosen: boolean; onChoose: () => void }

const PortChoice = ({ portId, isChosen, onChoose }: PortChoiceProps) => (
  <button
    type="button"
    onClick={onChoose}
    aria-pressed={isChosen}
    className={`${choiceLook(isChosen)} flex min-h-11 items-center gap-1.5 sm:gap-2 px-2 py-2 text-left`}
  >
    <StateArms portId={portId} />
    <span className="flex min-w-0 flex-col">
      <span className="font-serif text-[15px] font-bold sm:text-base text-stone-900">{PORTS[portId].name}</span>
      <span className="text-xs leading-tight text-stone-600">{rulerOf(portId)}</span>
    </span>
  </button>
)

/** What a captain would hear about the port before settling there; no prices, only customs. */
const PortCard = ({ portId }: { portId: PortId }) => {
  const port: Port = PORTS[portId]
  const { about, history } = PORT_STORIES[portId]
  return (
    <section
      aria-label={`Про порт: ${port.name}`}
      className="min-w-0 overflow-hidden rounded border border-amber-900/30 bg-[#fbf5e4]/60"
    >
      <div className="relative h-20 overflow-hidden border-b border-amber-900/30">
        <PortVignette portId={portId} />
      </div>
      <header className="px-3 pt-3">
        <h3 className="font-serif text-xl font-bold text-stone-900">{port.name}</h3>
        <p className="text-sm text-stone-600">{rulerOf(portId)}</p>
      </header>
      <div className="flex flex-col gap-3 p-3 text-sm text-stone-800">
        <p>{about}</p>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
          <Fact label="Від острова">{formatDays(daysFromIsland(portId))} шляху</Fact>
          <Fact label="Дешево">
            <Goods goods={port.produces} />
          </Fact>
          <Fact label="У ціні">
            <Goods goods={port.consumes} />
          </Fact>
          <Fact label="Ринок">
            {BIG_MARKETS.includes(portId)
              ? 'великий, ціни повільніше реагують на великі партії'
              : 'звичайний'}
          </Fact>
          <Fact label="Банк">{hasBank(portId) ? 'є' : 'немає'}</Fact>
          <Fact label="Верф">
            {SHIPYARD_TYPES[portId].map((type) => SHIP_TYPES[type].name.toLowerCase()).join(', ')}
          </Fact>
          <Fact label="Провізія">
            {formatDucats(barrelPrice(portId))} за бочку
            {CHEAP_FOOD_PORTS.includes(portId) && ', дешевше, ніж деінде'}
          </Fact>
          <Fact label="Найближче">
            {nearestPorts(portId, NEIGHBOURS_SHOWN)
              .map((near) => passageTo(near.portId, near.miles))
              .join(', ')}
          </Fact>
        </dl>
        <p className="border-t border-amber-900/20 pt-2 text-stone-600">{history}</p>
      </div>
    </section>
  )
}

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt className="text-stone-500">{label}</dt>
    <dd className="min-w-0">{children}</dd>
  </>
)

const Goods = ({ goods }: { goods: readonly GoodId[] }) => (
  <ul className="flex flex-wrap gap-x-3 gap-y-1">
    {goods.map((goodId) => (
      <li key={goodId} className="flex items-center gap-1">
        <GoodIcon goodId={goodId} className="h-5 w-5" />
        {GOODS[goodId].name.toLowerCase()}
      </li>
    ))}
  </ul>
)
