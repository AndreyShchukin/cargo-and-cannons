import { useState, type CSSProperties } from 'react'
import {
  CLEARING_DAYS,
  CLEARING_NEED,
  QUARTER_PLACE_IDS,
  type QuarterPlaceId,
} from '../../data/oldQuarter.ts'
import {
  clearingNow,
  isCleared,
  isInLine,
  isUnexplored,
  nextToClear,
  woodLacking,
  type OldQuarter,
} from '../../engine/oldQuarter.ts'
import type { GameState } from '../../state/game.ts'
import { woodToGive } from '../../state/oldQuarter.ts'
import { formatDays } from '../format.ts'
import { SceneLoader } from '../SceneLoader.tsx'
import { SEAL_BUTTON } from '../theme.ts'
import { useRevealed } from '../useRevealed.ts'
import { useHarbourArt } from './islandArt.ts'
import { Quote, SupplyBar } from './IslandParts.tsx'
import { SceneSpots, type IslandSpot } from './IslandScene.tsx'
import { RESIDENTS } from './islandText.ts'
import { PLACE_TEXT } from './oldQuarterText.ts'
import { WideStage } from './WideStage.tsx'

const WIDTH = 1112
const HEIGHT = 500

/** Where each house stands in the painting. */
const SPOTS: Record<QuarterPlaceId, Pick<IslandSpot<QuarterPlaceId>, 'at' | 'box'>> = {
  belfry: { at: { x: 113, y: 136 }, box: { x: 56, y: 118, w: 116, h: 326 } },
  bakery: { at: { x: 292, y: 262 }, box: { x: 204, y: 224, w: 200, h: 204 } },
  pilot: { at: { x: 515, y: 170 }, box: { x: 436, y: 152, w: 160, h: 270 } },
  dock: { at: { x: 720, y: 236 }, box: { x: 612, y: 218, w: 240, h: 206 } },
  founder: { at: { x: 972, y: 152 }, box: { x: 864, y: 134, w: 216, h: 296 } },
}

/** What the painting shows of each house: stones, the people's scaffold, or a lit doorway. */
const quarterStyle = (quarter: OldQuarter): CSSProperties =>
  Object.fromEntries(
    QUARTER_PLACE_IDS.flatMap((place) => [
      ...(quarter.sites[place].daysLeft === undefined ? [] : [[`--q-${place}-site`, 'inline']]),
      ...(isCleared(quarter, place)
        ? [
            [`--q-${place}-raw`, 'none'],
            [`--q-${place}-open`, 'inline'],
          ]
        : []),
    ]),
  ) as CSSProperties

/** The house that wants the captain most. */
const firstPlace = (quarter: OldQuarter): QuarterPlaceId =>
  QUARTER_PLACE_IDS.find((place) => isUnexplored(quarter, place)) ??
  clearingNow(quarter) ??
  nextToClear(quarter) ??
  'belfry'

type QuarterViewProps = {
  game: GameState
  quarter: OldQuarter
  /** The house looked at last, to come back to. */
  from: QuarterPlaceId | undefined
  onGive: (place: QuarterPlaceId) => void
  onEnter: (place: QuarterPlaceId) => void
}

/** The first town's street: five houses to clear one by one and go into. */
export const QuarterView = ({ game, quarter, from, onGive, onEnter }: QuarterViewProps) => {
  const [picked, setPicked] = useState<QuarterPlaceId>(() => from ?? firstPlace(quarter))
  const art = useHarbourArt('quarter')
  const isShown = useRevealed(art)
  const { box } = SPOTS[picked]
  // Where the view opens; it stays put while the captain looks around.
  const [start] = useState(box.x + box.w / 2)
  return (
    <article className="-mx-3 -my-3 flex min-h-0 flex-1 shrink-0 flex-col sm:-mx-5 sm:-my-4 short:-mx-3! short:-my-2! short:flex-row">
      <WideStage
        width={WIDTH}
        height={HEIGHT}
        start={start}
        className="min-h-72 w-full flex-1 bg-[#8c9284] sm:aspect-[1112/500] sm:max-h-[calc(100dvh-25rem)] sm:flex-none short:aspect-auto! short:max-h-none! short:min-h-48! short:w-[62%]!"
      >
        {(scale) => (
          <>
            <div
              role="group"
              aria-label="Старий квартал: який дім"
              aria-busy={!isShown}
              className="absolute top-0 left-0 origin-top-left select-none"
              style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }}
            >
              {art && (
                // The picture is our own file from the repository, drawn without scripts or links.
                <div
                  className="absolute inset-0"
                  style={quarterStyle(quarter)}
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: art }}
                />
              )}
              <SceneSpots
                spots={QUARTER_PLACE_IDS.map((id) => ({
                  id,
                  label: PLACE_TEXT[id].name,
                  ...SPOTS[id],
                  isCalling: isUnexplored(quarter, id),
                }))}
                picked={picked}
                scale={scale}
                onPick={setPicked}
              />
            </div>
            <SceneLoader kind="port" isGone={isShown} />
          </>
        )}
      </WideStage>
      <PlaceNote
        key={picked}
        game={game}
        quarter={quarter}
        place={picked}
        onGive={() => onGive(picked)}
        onEnter={() => onEnter(picked)}
      />
    </article>
  )
}

type PlaceNoteProps = {
  game: GameState
  quarter: OldQuarter
  place: QuarterPlaceId
  onGive: () => void
  onEnter: () => void
}

const TEXT = 'text-[15px] leading-snug sm:text-base short:text-sm!'

/** What stands between the captain and the house's door. */
const PlaceNote = ({ game, quarter, place, onGive, onEnter }: PlaceNoteProps) => {
  const { name, about, find } = PLACE_TEXT[place]
  const { given, daysLeft } = quarter.sites[place]
  const busy = clearingNow(quarter)
  const lacking = woodLacking(quarter, place)
  const wood = woodToGive(game, place)
  const isOpen = isCleared(quarter, place)
  return (
    <div
      aria-live="polite"
      className="flex min-h-[14.5rem] shrink-0 flex-col gap-2.5 border-t-2 border-[#8a6440] bg-[#fbf5e4] px-3.5 py-3 font-sans sm:min-h-48 sm:px-5 short:min-h-0! short:flex-1 short:overflow-y-auto short:border-t-0 short:border-l-2 short:px-3.5! short:py-2"
    >
      <h2 className="font-serif text-xl leading-tight font-bold text-stone-900 short:text-lg">
        {name}
      </h2>
      <Quote line={{ text: about.text, who: RESIDENTS[about.who] }} />
      {lacking > 0 && (
        <SupplyBar
          goodId={CLEARING_NEED.goodId}
          have={given[CLEARING_NEED.goodId] ?? 0}
          total={CLEARING_NEED.units}
          aboard={game.player.cargo.wood.quantity}
        />
      )}
      {busy && isInLine(quarter, place) && (
        <p className={TEXT}>
          Дерево вже тут. Розчищають по одному дому, зараз це {PLACE_TEXT[busy].name}, ще{' '}
          {formatDays(quarter.sites[busy].daysLeft ?? 0)}.
        </p>
      )}
      {daysLeft !== undefined && (
        <div>
          <p className={`${TEXT} mb-1.5 flex justify-between gap-2 font-semibold text-stone-900`}>
            Каміння прибирають
            <span className="font-normal text-stone-600">ще {formatDays(daysLeft)}</span>
          </p>
          <div
            aria-hidden="true"
            className="h-3 overflow-hidden rounded-full border border-[#b89a6a] bg-[#e4d3a8]"
          >
            <div
              className="h-full bg-[#6f7a45]"
              style={{ width: `${(1 - daysLeft / CLEARING_DAYS) * 100}%` }}
            />
          </div>
        </div>
      )}
      {isOpen && (
        <p className={TEXT}>
          {isUnexplored(quarter, place)
            ? 'Каміння прибрали. Усередині темно, але щось блищить.'
            : `${find.name} і сторінка журналу знайдені. ${find.gives}`}
        </p>
      )}
      {lacking > 0 && (
        <button
          type="button"
          onClick={onGive}
          disabled={wood === 0}
          className={`${SEAL_BUTTON} mt-auto min-h-11 w-full shrink-0 whitespace-nowrap`}
        >
          {wood > 0 ? `Передати ${wood} дерева` : 'У трюмі немає дерева'}
        </button>
      )}
      {isOpen && (
        <button
          type="button"
          onClick={onEnter}
          className={`${SEAL_BUTTON} mt-auto min-h-11 w-full shrink-0 whitespace-nowrap`}
        >
          Зайти з ліхтарем
        </button>
      )}
    </div>
  )
}
