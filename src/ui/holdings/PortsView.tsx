import { useMemo, useState, type ReactNode } from 'react'
import { GOODS, type GoodId } from '../../data/goods.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import { MANORS, manorYield } from '../../data/realEstate.ts'
import { STEWARDS } from '../../data/stewards.ts'
import { portsWithHoldings } from '../../engine/budget.ts'
import { warehouseCapacityIn, warehouseIn, warehouseLevelIn } from '../../engine/production.ts'
import { holdingIn, rentIn } from '../../engine/realEstate.ts'
import { stewardIn } from '../../engine/stewards.ts'
import { totalUnits } from '../../engine/trade.ts'
import { dockedPort, type GameState } from '../../state/game.ts'
import { stewardReport } from '../deck/deckTalk.ts'
import { Said } from '../deck/Said.tsx'
import { formatAmount, formatDays, formatDucats, formatPrice } from '../format.ts'
import { Coin, GoodIcon } from '../GoodIcon.tsx'
import { Stack } from '../hold/Stack.tsx'
import { Person } from '../people/Person.tsx'
import { useSceneArt } from '../sceneArt.ts'
import { Stars } from '../StewardSection.tsx'
import { SEAL_BUTTON } from '../theme.ts'
import type { YardState } from '../yard/art/town.ts'
import { LandPicture, WorkshopPicture, YardCrop, YardLayers } from '../yard/YardArt.tsx'
import { YARD_HEIGHT, YARD_WIDTH, yardSpots, type YardSpotId } from '../yard/yardLayout.ts'
import { yardLabel, yardNote, yardStateOf } from '../yard/yardNotes.ts'
import {
  firstPort,
  flagOf,
  isOwned,
  isWorkshop,
  lotsIn,
  markOf,
  portWords,
  workshopDay,
  workshopIdsIn,
} from './holdingsView.ts'
import '../hold/hold.css'
import './holdings.css'

type PortsViewProps = {
  game: GameState
  /** Goes to a port: into it when the ship lies there, else a course to it. */
  onGoTo: (portId: PortId) => void
  /** The place shown first; the port as a whole when left out. */
  initialSpot?: YardSpotId | undefined
}

/** The player's yards across the world: one painted at a time, the others as signs below it. */
export const PortsView = ({ game, onGoTo, initialSpot }: PortsViewProps) => {
  const ports = portsWithHoldings(game.estate)
  const [chosen, setChosen] = useState<PortId | undefined>(() => firstPort(game))
  const [spot, setSpot] = useState<YardSpotId | undefined>(initialSpot)
  // What was chosen may be gone by now: seized for a debt while the window is open.
  const portId = chosen && ports.includes(chosen) ? chosen : ports[0]
  if (!portId)
    return (
      <p className="font-sans text-sm text-stone-700">
        Поки нічого. Склад, майстерню, будинки чи землю купують у Господарстві порту, а управителя
        наймають у таверні.
      </p>
    )
  const isHere = dockedPort(game) === portId
  return (
    <div className="estates">
      <div className="estates-inner">
        <div className="estates-view">
          <Yard
            game={game}
            portId={portId}
            picked={spot}
            onPick={(next) => setSpot(next === spot ? undefined : next)}
          />
          {ports.length > 1 && (
            <ul className="estates-signs" aria-label="Порти з твоїм майном">
              {ports.map((each) => {
                const { tone, text } = flagOf(game, each)
                return (
                  <li key={each}>
                    <button
                      type="button"
                      aria-pressed={each === portId}
                      onClick={() => {
                        setChosen(each)
                        setSpot(undefined)
                      }}
                    >
                      <b>{PORTS[each].name}</b>
                      <span className={`is-${tone}`}>{text}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <div className="estates-told">
          <Told key={`${portId}/${spot}`} game={game} portId={portId} spot={spot} />
          <button
            type="button"
            className={`estates-go ${SEAL_BUTTON}`}
            onClick={() => onGoTo(portId)}
          >
            {isHere ? 'Зайти в порт' : game.voyage ? 'Плисти сюди' : 'Прокласти курс'}
          </button>
        </div>
      </div>
    </div>
  )
}

type YardProps = {
  game: GameState
  portId: PortId
  picked: YardSpotId | undefined
  onPick: (spot: YardSpotId) => void
}

const percent = (part: number, whole: number): string => `${(part / whole) * 100}%`

/** The port's own yard in small; whatever needs the captain has a mark over it. */
const Yard = ({ game, portId, picked, onPick }: YardProps) => {
  const art = useSceneArt('port', portId)
  // Kept while nothing in the picture changes, so that the clock does not redraw it.
  const drawn = JSON.stringify(yardStateOf(game, portId))
  const state = useMemo(() => JSON.parse(drawn) as YardState, [drawn])
  return (
    <div
      className="estates-yard"
      role="group"
      aria-label={`${PORTS[portId].name}: твоє господарство`}
      aria-busy={!art}
    >
      {picked && (
        <style>{`.estates-yard .yard-z-${picked}{filter:brightness(1.12) drop-shadow(0 0 2px #fff3c4) drop-shadow(0 0 8px #ffdf94)}`}</style>
      )}
      {art && <YardLayers art={art} state={state} />}
      <h4>{PORTS[portId].name}</h4>
      {yardSpots(workshopIdsIn(portId)).map((place) => {
        const mark = markOf(game, portId, place.id)
        return (
          <button
            key={place.id}
            type="button"
            aria-pressed={picked === place.id}
            aria-label={`${yardLabel(portId, place.id)}: ${yardNote(game, portId, place.id)}`}
            onClick={() => onPick(place.id)}
            style={{
              left: percent(place.x, YARD_WIDTH),
              top: percent(place.y, YARD_HEIGHT),
              width: percent(place.w, YARD_WIDTH),
              height: percent(place.h, YARD_HEIGHT),
            }}
          >
            {mark && (
              <span className={`estates-mark is-${mark}`} aria-hidden="true">
                {mark === 'trouble' ? '!' : <Coin className="h-5 w-5" />}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

type ToldProps = { game: GameState; portId: PortId; spot: YardSpotId | undefined }

/** A closer look at the place touched, and how things stand there. */
const Told = ({ game, portId, spot }: ToldProps) => {
  if (!spot)
    return (
      <Words title={PORTS[portId].name}>
        {portWords(game, portId)} Торкни будівлю, щоб зазирнути всередину.
      </Words>
    )
  if (spot === 'warehouse' && isOwned(game, portId, spot))
    return <Storehouse game={game} portId={portId} />
  if (spot === 'steward') return <StewardTold game={game} portId={portId} />
  return (
    <>
      <Look game={game} portId={portId} spot={spot} />
      <Words title={yardLabel(portId, spot)}>
        {isOwned(game, portId, spot) ? (
          <OwnedWords game={game} portId={portId} spot={spot} />
        ) : (
          <>Ще не твоє. Купують у Господарстві порту.</>
        )}
      </Words>
    </>
  )
}

const Words = ({ title, children }: { title: string; children: ReactNode }) => (
  <div aria-live="polite">
    <h4>{title}</h4>
    <p>{children}</p>
  </div>
)

type PlaceProps = { game: GameState; portId: PortId; spot: YardSpotId }

/** The inside of a workshop, the land, or the street's houses. */
const Look = ({ game, portId, spot }: PlaceProps) => {
  if (isWorkshop(spot)) {
    const isIdle = !isOwned(game, portId, spot) || workshopDay(game, spot).made === 0
    return (
      <WorkshopPicture workshopId={spot} isIdle={isIdle} isPaused={false} className="estates-look" />
    )
  }
  if (spot === 'land')
    return (
      <LandPicture portId={portId} isOwned={isOwned(game, portId, spot)} className="estates-look" />
    )
  return (
    <YardCrop
      state={yardStateOf(game, portId)}
      zone={spot === 'houses' ? 'houses' : 'warehouse'}
      className="estates-look"
    />
  )
}

const OwnedWords = ({ game, portId, spot }: PlaceProps) => {
  if (isWorkshop(spot)) {
    const { level, output, made, inputDays, missing, doneDay } = workshopDay(game, spot)
    return (
      <>
        Рівень {level}.{' '}
        {made > 0 ? (
          <>
            Робить <Good goodId={output} /> {formatAmount(made)} на день, сировини на{' '}
            {formatDays(inputDays)}.
          </>
        ) : missing.length > 0 ? (
          <span className="is-bad">
            Стоїть, бракує:{' '}
            {missing.map((goodId, index) => (
              <span key={goodId}>
                {index > 0 && ', '}
                <Good goodId={goodId} />
              </span>
            ))}
            .
          </span>
        ) : (
          <span className="is-bad">Стоїть: склад повний, нікуди складати.</span>
        )}
        {doneDay !== undefined &&
          ` Перебудова скінчиться дня ${doneDay}, ще ${formatDays(Math.max(0, doneDay - game.day))}.`}
      </>
    )
  }
  const { houses, till } = holdingIn(game.estate, portId)
  if (spot === 'houses')
    return (
      <>
        Твоїх {houses}. Оренда {formatDucats(houses * rentIn(game.estate, portId, game.towns))} на
        день.{till > 0 && ` У міській касі вже чекає ${formatDucats(till)}.`}
      </>
    )
  return (
    <>
      Щодня дає <Good goodId={MANORS[portId].good} /> {manorYield(portId)}, усе йде на склад.
    </>
  )
}

const Good = ({ goodId }: { goodId: GoodId }) => (
  <span className="whitespace-nowrap">
    <GoodIcon goodId={goodId} className="inline h-5 w-5 align-[-5px]" />{' '}
    {GOODS[goodId].name.toLowerCase()}
  </span>
)

/** Inside the storehouse: goods in piles, each telling what it cost. */
const Storehouse = ({ game, portId }: { game: GameState; portId: PortId }) => {
  const [picked, setPicked] = useState<GoodId | undefined>(undefined)
  const warehouse = warehouseIn(game.estate, portId)
  if (!warehouse) return null
  const lots = lotsIn(warehouse)
  const lot = lots.find(({ goodId }) => goodId === picked)
  return (
    <>
      {lots.length > 0 && (
        <div className="estates-stacks">
          {lots.map(({ goodId, quantity }) => (
            <Stack
              key={goodId}
              goodId={goodId}
              quantity={quantity}
              smuggled={warehouse[goodId].smuggled}
              isPicked={goodId === picked}
              onClick={() => setPicked(goodId === picked ? undefined : goodId)}
            />
          ))}
        </div>
      )}
      <Words title={`Склад, рівень ${warehouseLevelIn(game.estate, portId)}`}>
        Зайнято {formatAmount(totalUnits(warehouse))} з{' '}
        {formatAmount(warehouseCapacityIn(game.estate, portId))}.{' '}
        {lot
          ? `${GOODS[lot.goodId].name}: ${formatAmount(lot.quantity)} од., у середньому по ${formatPrice(warehouse[lot.goodId].averageCost)} дук.`
          : lots.length > 0
            ? 'Торкни товар, щоб дізнатися, почім він.'
            : 'Порожньо.'}
      </Words>
    </>
  )
}

const StewardTold = ({ game, portId }: { game: GameState; portId: PortId }) => {
  const steward = stewardIn(game.estate, portId)
  if (!steward)
    return (
      <Words title="Управитель">Місце вільне. Управителя наймають у таверні цього порту.</Words>
    )
  return (
    <Said
      face={<Person post="steward" name={steward.name} portId={portId} isSmall />}
      name={steward.name}
      about={
        <>
          Управитель <Stars skill={steward.skill} /> · {STEWARDS[steward.skill].wage} на день
        </>
      }
      words={stewardReport({ portId, steward }, game.day)}
    />
  )
}
