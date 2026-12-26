import { useState } from 'react'
import { SEAL_STANDING, SEALS_NEEDED, type CrownId } from '../../data/freeCity.ts'
import { RELICS } from '../../data/relics.ts'
import type { FreeCity } from '../../engine/village.ts'
import type { GameState } from '../../state/game.ts'
import {
  crownView,
  crownViews,
  isBellReady,
  isCouncilWriting,
  sealsOf,
  type CrownView,
} from '../../state/freeCity.ts'
import { CoatOfArms } from '../map/CoatOfArms.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { RelicArt } from '../treasure/RelicArt.tsx'
import { ENDING_REASON } from './ending/endingText.ts'
import { CROWN_NAME, CROWN_REASON, CROWN_SHORT } from './crownText.ts'
import { Quote, SupplyBar } from './IslandParts.tsx'
import { goodAmount } from './islandText.ts'
import { crownPorts } from './taskText.ts'

const TEXT = 'text-[15px] leading-snug sm:text-base short:text-sm!'

/** The crown worth a look first: a letter on its way, then a friend not written to yet. */
const firstCrown = (views: readonly CrownView[]): CrownId => {
  const open = views.find(({ state }) => state === 'written')
  const friend = views.find(({ state, isWelcome }) => state === 'unwritten' && isWelcome)
  const best = [...views]
    .filter(({ state }) => state === 'unwritten')
    .sort((a, b) => b.standing - a.standing)[0]
  return (open ?? friend ?? best ?? views[0])?.crown ?? 'england'
}

type TownHallProps = {
  game: GameState
  city: FreeCity
  onWrite: (crown: CrownId) => void
  onCouncil: () => void
  /** Up the tower: to raise the flag, or to see who lives how under it. */
  onTower: () => void
}

/** The council's chamber: the arms of the crowns on the wall, the captain's relics under them, a letter on the table. */
export const TownHall = ({ game, city, onWrite, onCouncil, onTower }: TownHallProps) => {
  const views = crownViews(game)
  const [picked, setPicked] = useState<CrownId>(() => firstCrown(views))
  const relics = game.career.relics ?? []
  return (
    <article className="-mx-3 -my-3 flex min-h-0 flex-1 shrink-0 flex-col sm:-mx-5 sm:-my-4 lg:grid lg:grid-cols-[1.5fr_1fr] short:-mx-3! short:-my-2! short:grid! short:grid-cols-[1.35fr_1fr]!">
      <div className="relative flex shrink-0 flex-col justify-between gap-1.5 overflow-hidden sm:gap-3 bg-[#5b4128] px-2 pt-1.5 sm:px-5 sm:pt-3 lg:min-h-[30rem] short:min-h-0! short:gap-1 short:overflow-y-auto short:pt-1.5">
        <Chamber />
        <ul className="relative grid grid-cols-6 gap-y-1.5 sm:gap-x-1 lg:grid-cols-4 lg:gap-y-2.5 short:grid-cols-6! short:gap-y-1!">
          {views.map((view) => (
            <li key={view.crown}>
              <Shield
                view={view}
                isPicked={view.crown === picked}
                onPick={() => setPicked(view.crown)}
              />
            </li>
          ))}
        </ul>
        <RelicShelf relics={relics} />
      </div>
      <div
        aria-live="polite"
        className="flex min-h-0 flex-1 shrink-0 flex-col gap-2.5 border-t-2 border-[#8a6440] bg-[#fbf5e4] px-3.5 py-3 font-sans sm:px-5 lg:border-t-0 lg:border-l-2 short:gap-1.5 short:overflow-y-auto short:border-t-0! short:border-l-2! short:px-3.5! short:py-2"
      >
        <p className="flex items-center justify-between gap-2">
          <span className="text-sm text-stone-600 sm:text-base short:text-sm!">
            Печаток{' '}
            <b className="text-stone-900">
              {sealsOf(city).length} з {SEALS_NEEDED}
            </b>
          </span>
          <button
            type="button"
            onClick={onCouncil}
            className={`${INK_BUTTON} min-h-11 whitespace-nowrap`}
          >
            Прохання людей
          </button>
        </p>
        {(city.ending || city.held) && (
          <div
            className={`${TEXT} flex flex-col gap-2 rounded border border-amber-900/30 bg-[#f1e3bd] px-3 py-2`}
          >
            <p>
              {city.ending
                ? ENDING_REASON[city.ending.kind]
                : 'Місто пережило ніч дзвону. Прапор на вежі чекає на твою руку.'}
            </p>
            <button
              type="button"
              onClick={onTower}
              className={`${city.ending ? INK_BUTTON : SEAL_BUTTON} min-h-11 whitespace-nowrap`}
            >
              {city.ending ? 'Хто де тепер' : 'На вежу'}
            </button>
          </div>
        )}
        {isBellReady(game) && !city.held && !city.ending && (
          <p className={`${TEXT} rounded border border-amber-900/30 bg-[#f1e3bd] px-3 py-2`}>
            {city.night
              ? 'Ескадра стоїть за туманом. Вона чекатиме, доки ти вирішиш, як її зустріти.'
              : 'Три справи скінчено, місто повне. Дзвін на вежі чекає лише на твою руку.'}
          </p>
        )}
        {isCouncilWriting(city) && (
          <LetterOnTable
            key={picked}
            view={crownView(game, picked)}
            onWrite={() => onWrite(picked)}
          />
        )}
      </div>
    </article>
  )
}

/** Oak panels, a beam and the city's banners, behind everything. */
const Chamber = () => (
  <svg
    viewBox="0 0 640 420"
    preserveAspectRatio="xMidYMid slice"
    className="absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="hall-oak" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7a5836" />
        <stop offset="1" stopColor="#553a22" />
      </linearGradient>
      <radialGradient id="hall-light" cx=".5" cy=".3" r=".8">
        <stop offset="0" stopColor="#ffdf9a" stopOpacity=".34" />
        <stop offset="1" stopColor="#140a04" stopOpacity=".42" />
      </radialGradient>
    </defs>
    <rect width="640" height="420" fill="url(#hall-oak)" />
    {Array.from({ length: 11 }, (_, i) => (
      <path key={i} d={`M${i * 64} 0V420`} stroke="#3f2a16" strokeWidth="2.5" opacity=".7" />
    ))}
    {[140, 280].map((y) => (
      <path key={y} d={`M0 ${y}H640`} stroke="#3f2a16" strokeWidth="6" opacity=".55" />
    ))}
    <path d="M0 0H640V12H0Z" fill="#3f2a16" />
    <rect width="640" height="420" fill="url(#hall-light)" />
  </svg>
)

type ShieldProps = { view: CrownView; isPicked: boolean; onPick: () => void }

const STATE_NOTE: Record<CrownView['state'], string> = {
  unwritten: '',
  written: ', лист у тебе',
  sealed: ', печатка є',
}

/** A country's arms on the wall, to touch: a letter tucked behind them, or the seal hung under them. */
const Shield = ({ view: { crown, state }, isPicked, onPick }: ShieldProps) => (
  <button
    type="button"
    aria-pressed={isPicked}
    aria-label={`${CROWN_SHORT[crown]}${STATE_NOTE[state]}`}
    onClick={onPick}
    className={`flex w-full flex-col items-center rounded border-2 px-0.5 pt-1 pb-0.5 outline-none focus-visible:ring-4 focus-visible:ring-[#e8c66e] active:scale-95 short:min-h-11 ${
      isPicked ? 'border-[#e2bd62] bg-[#2f1e0f]/55' : 'border-transparent hover:bg-[#2f1e0f]/30'
    }`}
  >
    <svg
      viewBox="-17 -15 34 33"
      className="h-14 w-full sm:h-16 lg:h-20 short:h-12!"
      aria-hidden="true"
    >
      {state === 'written' && (
        <g transform="translate(6 -4) rotate(14)">
          <path d="M0 -7H10V8H0Z" fill="#efe1bd" stroke="#5a3a20" strokeWidth=".8" />
          <path d="M2 -3H8M2 0H8M2 3H6" stroke="#8a6440" strokeWidth=".8" />
        </g>
      )}
      <CoatOfArms stateId={crown} x={0} y={0} size={28} />
      {state === 'sealed' && <WaxSeal x={8} y={10} />}
    </svg>
    <span className="font-sans text-[11px] leading-4 whitespace-nowrap text-[#f3e6c6] sm:text-sm short:text-[11px]!">
      {CROWN_SHORT[crown]}
    </span>
  </button>
)

/** A drop of wax with the seal pressed in. */
export const WaxSeal = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-3 3L-5 9L-2 7.5L0 10L2 7.5L5 9L3 3Z" fill="#7a5620" />
    <path
      d="M0 -6C3 -7 6 -4 6 -1C7 2 4 6 1 5.5C-2 7 -6 4 -5.5 1C-7 -2 -4 -6 0 -6Z"
      fill="#8a3a28"
      stroke="#4e1d12"
      strokeWidth=".8"
    />
    <circle r="3" fill="none" stroke="#c98a70" strokeWidth=".7" />
  </g>
)

/** Where the captain's relics stand for all to see. */
const RelicShelf = ({ relics }: { relics: readonly (keyof typeof RELICS)[] }) => (
  <div className="relative">
    {relics.length > 0 ? (
      <ul
        aria-label="Реліквії капітана"
        className="flex flex-wrap items-end justify-center gap-x-2 px-1"
      >
        {relics.map((id) => (
          <li key={id} title={RELICS[id].name}>
            <RelicArt id={id} className="h-9 w-9 sm:h-14 sm:w-14 short:h-8! short:w-8!" />
            <span className="sr-only">{RELICS[id].name}</span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="pb-1 text-center font-serif text-sm text-[#e6d3a4] italic short:pb-0 short:text-xs">
        Полиця чекає на реліквії з твоїх пригод.
      </p>
    )}
    <div
      aria-hidden="true"
      className="-mx-2 h-3 border-t-2 border-[#a87c4a] bg-[#6e4823] shadow-[0_4px_6px_rgba(0,0,0,.45)] sm:-mx-5"
    />
    <div aria-hidden="true" className="h-2.5 short:h-1" />
  </div>
)

type LetterOnTableProps = { view: CrownView; onWrite: () => void }

/** The council's letter to the crown the captain looks at. */
const LetterOnTable = ({ view, onWrite }: LetterOnTableProps) => {
  const { crown, state, standing, isWelcome, gift, aboard } = view
  return (
    <>
      <h2 className="font-serif text-xl leading-tight font-bold text-stone-900 sm:text-2xl short:text-lg!">
        Печатка {CROWN_NAME[crown]}
      </h2>
      <Quote line={{ text: CROWN_REASON[crown], who: 'Рада' }} className="short:hidden" />
      {state === 'sealed' ? (
        <p className={TEXT}>Лист повернувся з печаткою. Він лежить у скрині ради, під двома замками.</p>
      ) : (
        <>
          <p className={TEXT}>
            Добре ім’я в країні{' '}
            <b className={isWelcome ? 'text-[#4f6b2a]' : LOSS_TEXT}>{standing}</b>, треба{' '}
            {SEAL_STANDING}. Канцелярія: {crownPorts(crown)}.
          </p>
          <SupplyBar
            goodId={gift.goodId}
            note="у трюмі"
            have={aboard}
            total={gift.units}
            aboard={0}
          />
          <p className={`${TEXT} text-stone-600`}>
            Дарунок до листа: {goodAmount(gift.goodId, gift.units)}.
          </p>
        </>
      )}
      {state === 'unwritten' && (
        <button
          type="button"
          onClick={onWrite}
          className={`${SEAL_BUTTON} mt-auto min-h-11 w-full whitespace-nowrap`}
        >
          Написати лист
        </button>
      )}
      {state === 'written' && (
        <p className={`${TEXT} mt-auto font-semibold text-stone-900`}>
          Лист у твоїй каюті. Відкриєш його в порту.
        </p>
      )}
    </>
  )
}
