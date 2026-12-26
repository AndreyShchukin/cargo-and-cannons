import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import type { QuarterPlaceId } from '../../data/oldQuarter.ts'
import type { OldQuarter } from '../../engine/oldQuarter.ts'
import { Figure } from '../people/Person.tsx'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { ROOM_ART } from './islandArt.ts'
import { useIsGone } from './whoIsLeft.ts'
import { RESIDENT_LOOKS } from './islandLooks.ts'
import { RESIDENTS } from './islandText.ts'
import {
  DOOR,
  isSeen,
  LIGHT_REACH,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  THING_IDS,
  THINGS,
  withinRoom,
  type Point,
  type ThingId,
} from './lanternRules.ts'
import { PAGE_TEXT, pageNumber, PLACE_TEXT, type Remark } from './oldQuarterText.ts'
import { WideStage } from './WideStage.tsx'
import './lantern.css'

type LanternRoomProps = {
  place: QuarterPlaceId
  quarter: OldQuarter
  onTakePage: () => void
  onTakeFind: () => void
}

/** A dark room of the first town: the captain leads the lantern, and what it shows can be touched. */
export const LanternRoom = ({ place, quarter, onTakePage, onTakeFind }: LanternRoomProps) => {
  const [lantern, setLantern] = useState<Point>(DOOR[place])
  const [isAllLit, setAllLit] = useState(false)
  const [touched, setTouched] = useState<ThingId>()
  const taken: Record<ThingId, boolean> = {
    page: quarter.pages[place] !== undefined,
    find: quarter.finds[place] !== undefined,
    curio: false,
  }
  return (
    <article className="-mx-3 -my-3 flex min-h-0 flex-1 shrink-0 flex-col sm:-mx-5 sm:-my-4 short:-mx-3! short:-my-2!">
      <WideStage
        width={ROOM_WIDTH}
        height={ROOM_HEIGHT}
        start={DOOR[place].x}
        hasLowArrows
        className="min-h-72 w-full flex-1 bg-[#1d140d] sm:aspect-[1400/640] sm:max-h-[calc(100dvh-20rem)] sm:flex-none short:aspect-auto! short:max-h-none! short:min-h-40! short:flex-1!"
      >
        {(scale) => (
          <Room
            place={place}
            scale={scale}
            lantern={lantern}
            isAllLit={isAllLit}
            touched={touched}
            taken={taken}
            onLead={(to) => setLantern(withinRoom(to))}
            onTouch={setTouched}
          />
        )}
      </WideStage>
      <Said
        place={place}
        touched={touched}
        taken={taken}
        isAllLit={isAllLit}
        onLightAll={() => setAllLit(true)}
        onTakePage={onTakePage}
        onTakeFind={onTakeFind}
      />
    </article>
  )
}

type RoomProps = {
  place: QuarterPlaceId
  scale: number
  lantern: Point
  isAllLit: boolean
  touched: ThingId | undefined
  taken: Record<ThingId, boolean>
  onLead: (to: Point) => void
  onTouch: (thing: ThingId) => void
}

/** The lantern hangs a little aside, so that the hand does not cover what it lights. */
const HANDLE = { x: 46, y: 30 } as const

/** Sent to a glint, the lantern hangs above it and leaves the thing itself free to touch. */
const HUNG_ABOVE = 110

/** Dragged so near the edge of a narrow screen, the lantern takes the view along. */
const EDGE = 44
const EDGE_STEP = 14

const Room = ({ place, scale, lantern, isAllLit, touched, taken, onLead, onTouch }: RoomProps) => {
  const room = useRef<HTMLDivElement>(null)
  const grip = useRef<Point | undefined>(undefined)
  const pointAt = ({ clientX, clientY }: { clientX: number; clientY: number }): Point => {
    const box = room.current?.getBoundingClientRect()
    return box ? { x: (clientX - box.left) / scale, y: (clientY - box.top) / scale } : lantern
  }
  const takeUp = (event: PointerEvent<HTMLElement>) => {
    const at = pointAt(event)
    grip.current = { x: at.x - lantern.x, y: at.y - lantern.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const carry = (event: PointerEvent<HTMLElement>) => {
    if (!grip.current) return
    const slider = event.currentTarget.closest('[data-slider]')
    const frame = slider?.getBoundingClientRect()
    if (slider && frame) {
      if (event.clientX > frame.right - EDGE) slider.scrollLeft += EDGE_STEP
      if (event.clientX < frame.left + EDGE) slider.scrollLeft -= EDGE_STEP
    }
    const at = pointAt(event)
    onLead({ x: at.x - grip.current.x, y: at.y - grip.current.y })
  }
  const sendTo = ({ x, y }: Point) => {
    onLead({ x, y: y - HUNG_ABOVE })
    const slider = room.current?.closest('[data-slider]')
    slider?.scrollTo({ left: x * scale - slider.clientWidth / 2, behavior: 'smooth' })
  }
  const putDown = () => {
    grip.current = undefined
  }
  const at = `${lantern.x * scale}px ${lantern.y * scale}px`
  const reach = LIGHT_REACH * scale
  return (
    <div
      ref={room}
      role="group"
      aria-label={`${PLACE_TEXT[place].name} усередині`}
      className="absolute inset-0 select-none"
      // A mouse carries the lantern along; a finger drags it, or touches where it should go.
      onPointerMove={(event) =>
        event.pointerType === 'mouse' && !isAllLit && onLead(pointAt(event))
      }
      onClick={(event) => event.target === event.currentTarget && onLead(pointAt(event))}
    >
      <img
        src={ROOM_ART[place]}
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <div
        aria-hidden="true"
        className="lantern-dark pointer-events-none absolute inset-0"
        style={{
          opacity: isAllLit ? 0 : 1,
          background: `radial-gradient(circle ${reach}px at ${at}, rgba(20,12,7,0) 0%, rgba(20,12,7,.12) 45%, rgba(20,12,7,.9) 100%)`,
        }}
      />
      {!isAllLit && (
        <div
          aria-hidden="true"
          className="lantern-glow pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle ${reach * 0.9}px at ${at}, rgba(255,207,122,.34), rgba(255,176,80,0))`,
          }}
        />
      )}
      {!isAllLit && (
        <span
          aria-hidden="true"
          onPointerDown={takeUp}
          onPointerMove={carry}
          onPointerUp={putDown}
          onPointerCancel={putDown}
          className="absolute flex h-20 w-16 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center pointer-fine:pointer-events-none"
          style={{ left: (lantern.x + HANDLE.x) * scale, top: (lantern.y + HANDLE.y) * scale }}
        >
          <LanternFigure />
        </span>
      )}
      {THING_IDS.map((thing) => {
        const { x, y } = THINGS[place][thing]
        const isLit = isAllLit || isSeen(lantern, THINGS[place][thing])
        return (
          <Thing
            key={thing}
            name={thingName(place, thing)}
            left={x * scale}
            top={y * scale}
            isLit={isLit}
            isTouched={touched === thing}
            isTaken={taken[thing]}
            onPress={() => (isLit ? onTouch(thing) : sendTo({ x, y }))}
          />
        )
      })}
    </div>
  )
}

const thingName = (place: QuarterPlaceId, thing: ThingId): string =>
  thing === 'page' ? 'Журнал' : PLACE_TEXT[place][thing].name

type ThingProps = {
  name: string
  left: number
  top: number
  isLit: boolean
  isTouched: boolean
  isTaken: boolean
  onPress: () => void
}

/** Something in the room: a glint while it is dark, its name once the light falls on it. */
const Thing = ({ name, left, top, isLit, isTouched, isTaken, onPress }: ThingProps) => (
  <button
    type="button"
    aria-label={isLit ? name : 'Щось блищить у темряві'}
    aria-pressed={isLit ? isTouched : undefined}
    onClick={onPress}
    className="group absolute flex h-14 min-w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center outline-none"
    style={{ left, top }}
  >
    {isLit ? (
      <span
        className={`flex min-h-11 translate-y-9 items-center gap-1.5 border px-3 font-serif text-base font-bold whitespace-nowrap shadow-md group-focus-visible:ring-4 group-focus-visible:ring-[#e8c66e] sm:text-lg short:translate-y-7 short:text-sm! ${
          isTouched
            ? 'border-[#e2bd62] bg-[#5a3a20] text-[#f6ecd6]'
            : isTaken
              ? 'border-[#a08a62] bg-[#d9cba6] text-[#5a4a38]'
              : 'border-[#b89a6a] bg-[#f6ecd6] text-[#3f2c1a]'
        }`}
      >
        {name}
        {isTaken && <Tick />}
      </span>
    ) : (
      <span className="lantern-glint flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-dashed border-[#ffe2a0]/70 text-xl text-[#ffe2a0] group-focus-visible:ring-4 group-focus-visible:ring-[#e8c66e]">
        ✦
      </span>
    )}
  </button>
)

const Tick = () => (
  <svg viewBox="0 0 14 12" className="h-3 w-3.5" role="img" aria-label="знайдено">
    <path d="M1.5 6.5L5 10L12.5 1.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
  </svg>
)

const LanternFigure = () => (
  <svg viewBox="-24 -54 48 86" className="h-20 w-11 drop-shadow-[0_0_14px_#ffcf7a]">
    <path d="M-13 -26Q0 -52 13 -26" fill="none" stroke="#2a1c10" strokeWidth="3" />
    <path d="M-17 -26H17L12 -34H-12Z" fill="#4a3524" />
    <path d="M-14 -26H14V20H-14Z" fill="#ffe9b0" />
    <path d="M-5 12Q-7 0 0 -10Q7 0 5 12Z" fill="#e09a38" />
    <path d="M-14 -26V20M14 -26V20M0 -26V20" fill="none" stroke="#3a2818" strokeWidth="3" />
    <path d="M-18 20H18V28H-18Z" fill="#4a3524" />
  </svg>
)

type SaidProps = {
  place: QuarterPlaceId
  touched: ThingId | undefined
  taken: Record<ThingId, boolean>
  isAllLit: boolean
  onLightAll: () => void
  onTakePage: () => void
  onTakeFind: () => void
}

/** Under the room: a hint at first, then what is said of the thing touched, and taking it. */
const Said = ({
  place,
  touched,
  taken,
  isAllLit,
  onLightAll,
  onTakePage,
  onTakeFind,
}: SaidProps) => {
  const { find, curio } = PLACE_TEXT[place]
  if (touched === 'page')
    return (
      <SaidBar
        remark={{ text: `Це почерк засновника. „${PAGE_TEXT[place].title}“.`, who: 'beatris' }}
        note={
          taken.page
            ? `Сторінка ${pageNumber(place)} у тебе. Беатріс прочитає її в школі.`
            : `Сторінка ${pageNumber(place)} з 6.`
        }
      >
        {!taken.page && <TakeButton onPress={onTakePage}>Взяти сторінку</TakeButton>}
      </SaidBar>
    )
  if (touched === 'find')
    return (
      <SaidBar remark={find.remark} note={find.gives}>
        {!taken.find && <TakeButton onPress={onTakeFind}>{find.button}</TakeButton>}
      </SaidBar>
    )
  if (touched === 'curio') return <SaidBar remark={curio.remark} />
  return (
    <SaidBar
      note={
        isAllLit
          ? 'Торкнися речі, щоб роздивитися її.'
          : 'Веди ліхтар по кімнаті. Те, що він освітить, можна роздивитися.'
      }
    >
      {!isAllLit && (
        <button
          type="button"
          onClick={onLightAll}
          className={`${INK_BUTTON} min-h-11 shrink-0 whitespace-nowrap max-sm:w-full short:w-auto`}
        >
          Оглянути все
        </button>
      )}
    </SaidBar>
  )
}

const TakeButton = ({ onPress, children }: { onPress: () => void; children: string }) => (
  <button
    type="button"
    onClick={onPress}
    className={`${SEAL_BUTTON} min-h-11 shrink-0 whitespace-nowrap max-sm:w-full short:w-auto`}
  >
    {children}
  </button>
)

type SaidBarProps = { remark?: Remark; note?: string; children?: ReactNode }

const SaidBar = ({ remark: given, note, children }: SaidBarProps) => {
  const isGone = useIsGone(given?.who ?? 'tome')
  // Tome holds the lantern for the captain once the others have left.
  const remark = given && isGone ? { ...given, who: 'tome' as const } : given
  return (
    <div
      aria-live="polite"
      className="flex min-h-[11.5rem] shrink-0 flex-wrap content-between items-center gap-x-4 gap-y-2.5 border-t-2 border-[#8a6440] bg-[#fbf5e4] px-3.5 py-3 font-sans sm:min-h-28 sm:flex-nowrap sm:px-5 short:min-h-[4.75rem]! short:flex-nowrap! short:px-4! short:py-1.5!"
    >
      {remark && (
        <span className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-[#8a6440] bg-[#d9c494] sm:h-16 sm:w-16 short:h-11! short:w-11!">
          <Figure
            look={RESIDENT_LOOKS[remark.who]}
            isSmall
            className="absolute top-[-25%] left-[-50%] w-[200%] max-w-none"
          />
        </span>
      )}
      <div className="min-w-0 flex-1 max-sm:basis-52">
        {remark && (
          <p className="font-serif text-base leading-snug text-[#4a3420] italic sm:text-lg short:text-sm!">
            «{remark.text}»{' '}
            <span className="font-sans text-sm text-stone-600 not-italic short:text-xs">
              {RESIDENTS[remark.who]}
            </span>
          </p>
        )}
        {note && <p className="text-[15px] leading-snug sm:text-base short:text-sm!">{note}</p>}
      </div>
      {children}
    </div>
  )
}
