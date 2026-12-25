import { achievement } from '../../data/achievements.ts'
import type { PortId } from '../../data/ports.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import { PORT_STATE, type StateId } from '../../data/states.ts'
import type { SeaEvent } from '../../engine/events.ts'
import { createIsland } from '../../engine/island.ts'
import type { Galleon } from '../../engine/galleon.ts'
import type { WhaleMeeting } from '../../engine/whale.ts'
import type { TreasureMap } from '../../engine/treasure.ts'
import captain from '../captainArt/captain.webp'
import { AchievementSeal } from '../achievements/AchievementSeal.tsx'
import { GoodIcon } from '../GoodIcon.tsx'
import { BranchCrest } from '../map/CaptainArt.tsx'
import { chartArt } from '../map/chartArt.ts'
import { CoatOfArms } from '../map/CoatOfArms.tsx'
import { BellArt, DiveScene } from '../galleon/DiveScene.tsx'
import { DutchmanScene, LettersArt } from '../dutchman/DutchmanScene.tsx'
import { AmbergrisArt } from '../whale/AmbergrisArt.tsx'
import { WhaleScene } from '../whale/WhaleScene.tsx'
import { KrakenCrest, KrakenView } from '../kraken/KrakenView.tsx'
import { SeaEventScene } from '../map/SeaEventScene.tsx'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK } from '../ships/shipLooks.ts'
import { PlaceIcon } from '../PlaceIcon.tsx'
import { useSceneArt } from '../sceneArt.ts'
import { hasStandInArt } from '../sceneStandIns.ts'
import { ShipPicture } from '../ShipCatalog.tsx'
import { BUILDING_ART } from '../island/islandArt.ts'
import { IslandScene } from '../island/IslandScene.tsx'
import licence from '../tradeArt/licence.webp'
import smugglers from '../tradeArt/smugglers.webp'
import { CoastScrap } from '../treasure/CoastScrap.tsx'
import { RelicArt } from '../treasure/RelicArt.tsx'
import { WorkshopIcon } from '../WorkshopIcon.tsx'
import { WorkshopPicture } from '../yard/YardArt.tsx'
import { GamePicture } from '../GamePicture.tsx'
import type { ArtId, Picture } from './types.ts'

const ART = {
  city: chartArt.city,
  town: chartArt.town,
  village: chartArt.village,
  hoy: chartArt.hoy,
  compass: chartArt.compass,
  serpent: chartArt.serpent,
  hold: chartArt.hold,
  hull: chartArt.hull,
  guns: chartArt.guns,
  food: chartArt.food,
  medicine: chartArt.medicine,
  crew: chartArt.crew,
  coin: chartArt.coin,
  chest: chartArt.net,
  errands: chartArt.errands,
} as const satisfies Record<ArtId, string>

const BANNERS = { licence, smugglers, captain } as const

/** One of each thing the sea sends, as the scene wants it. */
const EVENTS = {
  storm: { kind: 'storm', hullLost: 10 },
  'fair-wind': { kind: 'fair-wind' },
  wreck: { kind: 'wreck', spoils: { gold: 400, cargoTaken: false } },
  sickness: { kind: 'sickness', sick: 3 },
} as const satisfies Record<string, SeaEvent>

const Arms = ({ stateId, className }: { stateId: StateId; className: string }) => (
  <svg viewBox="-12 -13 24 26" className={className} aria-hidden="true">
    <CoatOfArms stateId={stateId} x={0} y={0} size={24} />
  </svg>
)

/** A thing drawn small, for lists, chapter cards and links. */
export const Thumbnail = ({ picture, className }: { picture: Picture; className: string }) => {
  switch (picture.kind) {
    case 'ship':
      return <ShipPicture type={picture.type} className={className} />
    case 'port':
      return <Arms stateId={PORT_STATE[picture.portId]} className={className} />
    case 'state':
      return <Arms stateId={picture.stateId} className={className} />
    case 'good':
      return <GoodIcon goodId={picture.goodId} className={className} />
    case 'workshop':
      return <WorkshopIcon workshopId={picture.workshopId} className={className} />
    case 'place':
      return <PlaceIcon place={picture.place} className={className} />
    case 'game':
      return <GamePicture gameId={picture.gameId} className={className} />
    case 'branch':
      return (
        <span className={`${className} flex items-center justify-center`}>
          <BranchCrest branch={picture.branch} size={36} />
        </span>
      )
    case 'event':
      return <img src={EVENT_ART[picture.event]} alt="" className={`${className} object-contain`} />
    case 'art':
      return <img src={ART[picture.art]} alt="" className={`${className} object-contain`} />
    case 'relic':
      return <RelicArt id={picture.relic} className={className} />
    case 'achievement': {
      const { tier, emblem } = achievement(picture.achievement)
      return (
        <span className={`${className} [&>svg]:h-full [&>svg]:w-full`}>
          <AchievementSeal tier={tier} emblem={emblem} isEarned size={40} />
        </span>
      )
    }
    case 'kraken':
      return <KrakenCrest className={className} />
    case 'galleon':
      return <BellArt className={className} />
    case 'whale':
      return <AmbergrisArt className={className} />
    case 'dutchman':
      return <LettersArt className={className} />
    case 'treasure-map':
      return <CoastScrap map={SAMPLE_MAP} className={className} />
    case 'island':
      return <img src={BUILDING_ART.store} alt="" className={`${className} rounded object-cover`} />
    case 'banner':
      return (
        <img src={BANNERS[picture.banner]} alt="" className={`${className} rounded object-cover`} />
      )
  }
}

/** Any map will do for a picture: this one shows the Balearic shores. */
const SAMPLE_MAP: TreasureMap = {
  seed: 7,
  cross: { lat: 39.9, lon: 3 },
  offing: { lat: 39.95, lon: 3.15 },
  source: 'bottle',
}

/** The bell at the wreck, a diver swimming from it. */
const SAMPLE_GALLEON: Galleon = {
  seed: 1,
  site: 'cadiz',
  dives: 0,
  raised: [],
  chain: 1,
  isBelow: true,
}

/** The party at work, and the island beginning to stir. */
const SAMPLE_WHALE: WhaleMeeting = { seed: 1, stage: 'ashore' }

/** The camp as the captain first finds it. */
const CAMP = createIsland()

const EVENT_ART = {
  storm: chartArt.serpent,
  'fair-wind': chartArt.hoy,
  wreck: chartArt.hold,
  sickness: chartArt.medicine,
} as const

const FRAME = 'w-full overflow-hidden rounded-lg border border-amber-900/25'

/** The picture at the head of an article, as wide as the page. */
export const HeadPicture = ({ picture }: { picture: Picture }) => {
  if (picture.kind === 'port' && !hasStandInArt(picture.portId))
    return <Harbour portId={picture.portId} />
  if (picture.kind === 'event')
    return <SeaEventScene event={EVENTS[picture.event]} shipType="caravel" still />
  if (picture.kind === 'kraken') return <KrakenView shipType="fluyt" moment="omen" />
  if (picture.kind === 'galleon')
    return <DiveScene galleon={SAMPLE_GALLEON} className={FRAME} />
  if (picture.kind === 'whale') return <WhaleScene whale={SAMPLE_WHALE} className={FRAME} />
  if (picture.kind === 'dutchman')
    return <DutchmanScene moment="sighted" className={FRAME} />
  if (picture.kind === 'banner')
    return (
      <img
        src={BANNERS[picture.banner]}
        alt=""
        className={
          picture.banner === 'captain'
            ? 'h-52 w-full object-contain sm:h-64 short:h-44'
            : `${FRAME} aspect-[11/5] object-cover short:aspect-[3/1]`
        }
      />
    )
  if (picture.kind === 'island')
    return <IslandScene island={CAMP} label="Табір на острові" spots={[]} onPick={() => {}} />
  if (picture.kind === 'workshop')
    return (
      <WorkshopPicture
        workshopId={picture.workshopId}
        isIdle={false}
        isPaused={false}
        className="mx-auto aspect-[36/22] max-w-xl short:max-w-xs"
      />
    )
  if (picture.kind === 'ship') return <ShipAtSea type={picture.type} />
  return (
    <div
      className={`${FRAME} flex items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#fbf5e4,#e6d3a3)] p-3`}
    >
      <Thumbnail picture={picture} className="h-28 w-28 sm:h-36 sm:w-36 short:h-24 short:w-24" />
    </div>
  )
}

/** The ship under sail, with the sea running the whole width of the frame. */
const ShipAtSea = ({ type }: { type: ShipTypeId }) => (
  <div className={`${FRAME} bg-[radial-gradient(circle_at_50%_40%,#fbf5e4,#e6d3a3)]`}>
    <svg
      viewBox="-60 -36 120 43"
      preserveAspectRatio="xMidYMax slice"
      className="block h-44 w-full sm:h-60 short:h-36"
      aria-hidden="true"
    >
      <rect x="-60" y="0" width="120" height="7" fill="#bfc3ab" />
      <path d="M-60 0 H60" stroke="#5a3c20" strokeWidth="0.3" opacity="0.6" />
      <ShipFigure type={type} look={PLAYER_LOOK} />
    </svg>
  </div>
)

/** The port seen from its quay; its country's arms stand there until the painting arrives. */
const Harbour = ({ portId }: { portId: PortId }) => {
  const art = useSceneArt('port', portId)
  return (
    <div className={`${FRAME} aspect-[1112/552] bg-[#e8dcbc] [&_svg]:block [&_svg]:w-full`}>
      {art ? (
        // The picture is our own file from the repository, drawn without scripts or links.
        <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />
      ) : (
        <div className="flex h-full items-center justify-center opacity-60">
          <Arms stateId={PORT_STATE[portId]} className="h-24 w-24" />
        </div>
      )}
    </div>
  )
}
