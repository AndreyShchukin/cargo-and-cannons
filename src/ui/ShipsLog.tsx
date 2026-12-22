import type { ReactNode } from 'react'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import { PORT_STATE } from '../data/states.ts'
import type { GameState } from '../state/game.ts'
import { currencyName, formatAmount } from './format.ts'
import { chartArt } from './map/chartArt.ts'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { ShipFigure } from './ships/shipFigure.tsx'
import { PLAYER_LOOK } from './ships/shipLooks.ts'
import { placeName } from './useGame.ts'

/**
 * The saved game as the ship's log lying open on the cabin's desk: walnut leather with
 * gilt corners like the encyclopedia beside it, and the player's own ship on the painted
 * sea of the game's map.
 */
export const ShipsLog = ({ saved }: { saved: GameState }) => (
  <span className="cabin-lift cabin-book block">
    <Volume />
    <span className="absolute inset-0 flex text-center">
      <span className="flex w-1/2 min-w-0 flex-col items-center pt-[21px] pr-[20px] pl-[29px]">
        <Heading>Судновий журнал</Heading>
        <ShipVignette type={saved.ship.type} />
        <span className="mt-1.5 max-w-full truncate text-lg leading-[22px] font-bold text-[#5a3a1c] italic">
          «{saved.captain.shipName}»
        </span>
        <span className="text-[13px] leading-4 text-stone-600">
          {SHIP_TYPES[saved.ship.type].name}
        </span>
        <Flourish />
        <span className="max-w-full truncate text-[17px] leading-[21px] font-bold text-stone-900">
          {saved.captain.name}
        </span>
      </span>
      <span className="flex w-1/2 min-w-0 flex-col items-center pt-[21px] pr-[29px] pl-[20px]">
        <Heading>Останній запис</Heading>
        <span className="mt-2 text-[30px] leading-9 font-bold whitespace-nowrap text-[#4a2c14] tabular-nums">
          День {saved.day}
        </span>
        <Flourish />
        <Whereabouts location={saved.location} />
        <Flourish />
        <span className="flex max-w-full items-center gap-2 text-left">
          <img src={chartArt.coin} alt="" className="h-10 w-10 shrink-0 object-contain" />
          <span className="flex flex-col">
            <span className="text-xl leading-6 font-bold whitespace-nowrap text-stone-900 tabular-nums">
              {formatAmount(saved.player.gold)}
            </span>
            <span className="text-[13px] leading-4 text-stone-600 italic">
              {currencyName(saved.player.gold)}
            </span>
          </span>
        </span>
      </span>
    </span>
  </span>
)

const Heading = ({ children }: { children: ReactNode }) => (
  <span className="text-[13px] leading-4 whitespace-nowrap text-[#7a5228] italic">{children}</span>
)

/** A gilt rule with a lozenge, as on the panels over the map. */
const Flourish = () => (
  <svg
    width="130"
    height="9"
    viewBox="-65 -4.5 130 9"
    className="my-1.5 shrink-0"
    aria-hidden="true"
  >
    <path d="M-62 0 H-9 M9 0 H62" stroke="#b7791f" />
    <path d="M0 -3.5 L4 0 L0 3.5 L-4 0Z" fill="#b7791f" />
  </svg>
)

const Whereabouts = ({ location }: { location: GameState['location'] }) => {
  const isInPort = location.kind === 'port'
  return (
    <span className="flex max-w-full items-center gap-2 text-left">
      {isInPort ? (
        <svg viewBox="-12 -13 24 26" className="h-9 w-8 shrink-0" aria-hidden="true">
          <CoatOfArms stateId={PORT_STATE[location.portId]} x={0} y={0} size={24} />
        </svg>
      ) : (
        <img src={chartArt.compass} alt="" className="h-9 w-9 shrink-0 object-contain" />
      )}
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-lg leading-[22px] font-bold text-stone-900 first-letter:uppercase">
          {placeName(location)}
        </span>
        <span className="text-[13px] leading-4 text-stone-600 italic">
          {isInPort ? 'у гавані' : 'під вітрилами'}
        </span>
      </span>
    </span>
  )
}

/** The player's ship under sail on the map's painted sea, in a gilt frame. */
const ShipVignette = ({ type }: { type: ShipTypeId }) => (
  <svg
    width="156"
    height="104"
    viewBox="-39 -36 78 52"
    className="mt-2 shrink-0"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="logSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#d9b98a" />
        <stop offset="1" stopColor="#f3e2b8" />
      </linearGradient>
      <clipPath id="logFrame">
        <rect x="-38" y="-35" width="76" height="50" rx="3" />
      </clipPath>
    </defs>
    <g clipPath="url(#logFrame)">
      <rect x="-39" y="-36" width="78" height="38" fill="url(#logSky)" />
      <image
        href={chartArt.ocean}
        x="-39"
        y="-1"
        width="78"
        height="78"
        preserveAspectRatio="xMidYMin slice"
      />
      <ShipFigure type={type} look={PLAYER_LOOK} />
      <path
        d="M-39 4.5 q5 -2.5 10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0"
        fill="none"
        stroke="#d6e6dc"
        strokeWidth=".7"
        opacity=".7"
      />
    </g>
    <rect
      x="-38"
      y="-35"
      width="76"
      height="50"
      rx="3"
      fill="none"
      stroke="#4a2c14"
      strokeWidth="2"
    />
    <rect
      x="-38"
      y="-35"
      width="76"
      height="50"
      rx="3"
      fill="none"
      stroke="#d9a441"
      strokeWidth=".9"
    />
  </svg>
)

/** The book itself: the cover with its gilt corners, the stack of pages, the two open ones, the ribbon. */
const Volume = () => (
  <svg
    width="420"
    height="280"
    viewBox="0 0 420 280"
    className="block overflow-visible"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="logCover" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#6b4020" />
        <stop offset="1" stopColor="#3a2010" />
      </linearGradient>
      <linearGradient id="logPages">
        <stop offset="0" stopColor="#e2cd9a" />
        <stop offset=".1" stopColor="#f6ebcf" />
        <stop offset=".4" stopColor="#f1e4c3" />
        <stop offset=".5" stopColor="#a8854f" />
        <stop offset=".6" stopColor="#f1e4c3" />
        <stop offset=".9" stopColor="#f6ebcf" />
        <stop offset="1" stopColor="#e2cd9a" />
      </linearGradient>
    </defs>
    {/* The cover's thickness, straight down the screen once the book lies turned. */}
    <rect x="-2" y="12" width="420" height="280" rx="7" fill="#25140a" />
    <rect width="420" height="280" rx="7" fill="url(#logCover)" stroke="#25140a" />
    <rect x="4" y="4" width="412" height="272" rx="4" fill="none" stroke="#d9a441" />
    <path
      d="M0 7 Q0 0 7 0 H34 L0 34Z M420 7 Q420 0 413 0 H386 L420 34Z M0 273 Q0 280 7 280 H34 L0 246Z M420 273 Q420 280 413 280 H386 L420 246Z"
      fill="#d9a441"
      stroke="#7a5a32"
    />
    <g fill="#d8c08c" stroke="#8a6f48" strokeWidth=".7">
      <rect x="9" y="11" width="402" height="262" rx="2" />
      <rect x="11.5" y="10" width="397" height="260" rx="2" />
      <rect x="14" y="9" width="392" height="258" rx="2" />
    </g>
    <path
      d="M16.5 8 H197 Q210 8 210 13 Q210 8 223 8 H403.5 V264 H223 Q210 264 210 269 Q210 264 197 264 H16.5Z"
      fill="url(#logPages)"
      stroke="#8a6f48"
      strokeWidth=".7"
    />
    <g fill="none" stroke="#b7791f" opacity=".75">
      <rect x="23" y="14.5" width="171" height="243" rx="1" />
      <rect x="226" y="14.5" width="171" height="243" rx="1" />
      <g strokeWidth=".6">
        <rect x="26" y="17.5" width="165" height="237" rx="1" />
        <rect x="229" y="17.5" width="165" height="237" rx="1" />
      </g>
    </g>
    <path
      d="M205 9 H215 V292 L210 286 L205 292Z"
      fill="#7f3420"
      stroke="#4a1c10"
      strokeWidth=".8"
    />
  </svg>
)
