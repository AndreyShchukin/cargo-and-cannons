import { IS_APP } from '../platform/app.ts'
import { useCallback, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { useEscape } from './useEscape.ts'
import { CAPTAIN_NAME_IDEAS, MAX_NAME_LENGTH, pickIdea, SHIP_NAME_IDEAS } from '../data/captain.ts'
import type { PortId } from '../data/ports.ts'
import { RELICS, type RelicId } from '../data/relics.ts'
import { SHIP_TYPES, STARTING_SHIP_TYPE } from '../data/ships.ts'
import { STARTING_GOLD } from '../data/player.ts'
import { STARTING_PORT, type GameSetup, type GameState } from '../state/game.ts'
import './regatta/regatta.css'
import { RACE_DAYS } from '../data/regatta.ts'
import { daysLeftInWeek, weekOf } from '../engine/regatta.ts'
import { shownDay } from '../state/regatta.ts'
import { readBook } from '../state/regattaBook.ts'
import { browserStorage } from '../state/save.ts'
import { formatDays, formatDucats } from './format.ts'
import {
  CabinStage,
  Candle,
  CandleLight,
  Coins,
  Dividers,
  NamePlank,
  SeaChart,
  Tome,
} from './CabinScene.tsx'
import { CabinRelics, RelicCard } from './CabinRelics.tsx'
import { CANDLE_FLAME, captionLift, positionOf, tagZoomFor, useCabinFit, type CabinFit } from './cabinLayout.ts'
import { EncyclopediaBook, type Place } from './encyclopedia/EncyclopediaBook.tsx'
import { MAP_CURSOR, PICK_CURSOR } from './map/cursors.ts'
import { ShipsLog } from './ShipsLog.tsx'
import { Story } from './story/Story.tsx'
import { StartPortPicker } from './StartPortPicker.tsx'
import { relicEffect } from './treasure/treasureText.ts'
import { INK_BUTTON, INK_INPUT, LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from './theme.ts'

type StartScreenProps = {
  /** The game kept in the browser, if there is one to go back to. */
  saved: GameState | undefined
  onContinue: () => void
  onStart: (setup: GameSetup) => void
  /** To the harbour of the weekly regatta. */
  onRegatta: () => void
}

const CURSORS = { '--cursor-quill': MAP_CURSOR, '--cursor-pick': PICK_CURSOR } as CSSProperties

type Hovered = 'regatta' | 'ledger' | 'chart' | 'tome' | undefined

const CAPTIONS: Record<Exclude<Hovered, undefined>, string> = {
  regatta: `Регата тижня: ${RACE_DAYS} днів, однаковий старт. Твоє плавання зачекає`,
  ledger: 'Продовжити з того місця, де ти зупинився',
  chart: `Нова гра: ${SHIP_TYPES[STARTING_SHIP_TYPE].name.toLowerCase()} із уламків, ${formatDucats(STARTING_GOLD)} і острів, якого немає на картах`,
  tome: 'Енциклопедія: кораблі, порти, товари й усі правила моря',
}
const IDLE_CAPTION = 'Обери річ на столі'

/**
 * The first screen: the merchant's cabin. The ship's log on the desk carries on with the
 * saved game, the sea chart tells the story and sets the first course, the tome opens the encyclopedia.
 */
export const StartScreen = ({ saved, onContinue, onStart, onRegatta }: StartScreenProps) => {
  const [step, setStep] = useState<'cabin' | 'story' | 'course'>('cabin')
  const fit = useCabinFit()
  const toCourse = useCallback(() => setStep('course'), [])
  if (step === 'story') return <Story lastLabel="Відпливти" onDone={toCourse} />
  return (
    <main className="themed-cursors fixed inset-0 overflow-hidden select-none" style={CURSORS}>
      {step === 'course' ? (
        <>
          <CabinStage fit={fit}>
            <NamePlank style={positionOf(fit, 'plank')} />
            <Candle flame={CANDLE_FLAME[fit.layout]} />
            <CandleLight flame={CANDLE_FLAME[fit.layout]} />
          </CabinStage>
          <div className="absolute inset-0 flex overflow-y-auto bg-black/45 safe-p-3 select-text sm:safe-p-6">
            <div className="m-auto w-full max-w-4xl">
              <NewGameCard saved={saved} onStart={onStart} onBack={() => setStep('cabin')} />
            </div>
          </div>
        </>
      ) : (
        <Cabin fit={fit} saved={saved} onContinue={onContinue} onNewGame={() => setStep('story')} onRegatta={onRegatta} />
      )}
    </main>
  )
}

/** How long the week's race stays open, or that one waits to be sailed on. */
const regattaNoteNow = (): string => {
  const now = Date.now()
  const { run } = readBook(browserStorage(), weekOf(now))
  if (run) return `Заїзд триває, день ${shownDay(run, run.day)}`
  const days = daysLeftInWeek(now)
  return days === 1 ? 'Останній день' : `Ще ${formatDays(days)}`
}

type CabinProps = {
  fit: CabinFit
  saved: GameState | undefined
  onContinue: () => void
  onNewGame: () => void
  onRegatta: () => void
}

const Cabin = ({ fit, saved, onContinue, onNewGame, onRegatta }: CabinProps) => {
  const [hovered, setHovered] = useState<Hovered>(undefined)
  const [isBookOpen, setBookOpen] = useState(false)
  const relics = saved?.career.relics ?? []
  const [hoveredRelic, setHoveredRelic] = useState<RelicId | undefined>(undefined)
  const [openRelic, setOpenRelic] = useState<RelicId | undefined>(undefined)
  const [bookPlace, setBookPlace] = useState<Place | undefined>(undefined)
  const tome = useRef<HTMLButtonElement>(null)
  const closeBook = useCallback((byKeyboard: boolean) => {
    setBookOpen(false)
    // After a tap the book must not stay lit, so only the keyboard gets its place back.
    if (byKeyboard) requestAnimationFrame(() => tome.current?.focus())
  }, [])
  const tagZoom = tagZoomFor(fit)
  const [regattaNote] = useState(regattaNoteNow)
  /** Only a mouse lifts a thing: a finger would leave it lifted after the tap. */
  const hoverHandlers = (key: Exclude<Hovered, undefined>) => ({
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === 'mouse') setHovered(key)
    },
    onPointerLeave: () => setHovered(undefined),
    onFocus: () => setHovered(key),
    onBlur: () => setHovered(undefined),
  })
  return (
    <>
      <div inert={isBookOpen || openRelic !== undefined}>
        <CabinStage fit={fit}>
          <NamePlank style={positionOf(fit, 'plank')} />
          <button
            type="button"
            onClick={onRegatta}
            aria-label={`Регата тижня: ${regattaNote}`}
            className="regatta-window absolute m-0 rounded-t-[210px] border-0 bg-transparent p-0 outline-none"
            style={{ ...positionOf(fit, 'window'), width: 440, height: 340 }}
            {...hoverHandlers('regatta')}
          >
            <ObjectTag zoom={tagZoom} left="50%" top={64} title="Регата" note={regattaNote} />
          </button>
          <button
            type="button"
            onClick={onNewGame}
            aria-label="Нове плавання: нова гра"
            className={`cabin-obj ${hovered === 'chart' ? 'is-hovered' : ''}`}
            style={{ ...positionOf(fit, 'chart'), width: 540, height: 320 }}
            {...hoverHandlers('chart')}
          >
            <span className="cabin-silhouette" aria-hidden="true">
              <span className="cabin-silhouette-shape cabin-chart rounded-[3px]" />
            </span>
            <span className="cabin-lift cabin-chart block rounded-[3px] bg-[#276371] shadow-[0_26px_34px_rgba(0,0,0,.55)]">
              <SeaChart />
            </span>
            <ObjectTag zoom={tagZoom} left="60%" title="Нове плавання" note="Нова карта" />
          </button>
          {saved && (
            <button
              type="button"
              onClick={onContinue}
              aria-label={`Продовжити: капітан ${saved.captain.name}, день ${saved.day}`}
              className={`cabin-obj ${hovered === 'ledger' ? 'is-hovered' : ''}`}
              style={{ ...positionOf(fit, 'book'), width: 420, height: 280 }}
              {...hoverHandlers('ledger')}
            >
              <span className="cabin-silhouette" aria-hidden="true">
                <span className="cabin-silhouette-shape cabin-book rounded-md" />
              </span>
              <ShipsLog saved={saved} />
              <ObjectTag zoom={tagZoom} left="50%" title="Продовжити" note="Рахункова книга" />
            </button>
          )}
          <button
            ref={tome}
            type="button"
            onClick={() => {
              setHovered(undefined)
              setBookOpen(true)
            }}
            aria-label="Енциклопедія: довідник гри"
            className={`cabin-obj ${hovered === 'tome' ? 'is-hovered' : ''}`}
            style={{ ...positionOf(fit, 'tome'), width: 165, height: 208 }}
            {...hoverHandlers('tome')}
          >
            <span className="cabin-silhouette" aria-hidden="true">
              <span className="cabin-silhouette-shape cabin-tome rounded-md" />
            </span>
            <span className="cabin-lift cabin-tome block">
              <Tome />
            </span>
            <ObjectTag zoom={tagZoom} left="50%" title="Енциклопедія" />
          </button>
          <Candle flame={CANDLE_FLAME[fit.layout]} />
          <Dividers style={positionOf(fit, 'dividers')} />
          <Coins style={positionOf(fit, 'coins')} />
          <Coins style={positionOf(fit, 'coins2')} few />
          <CabinRelics
            layout={fit.layout}
            relics={relics}
            hovered={hoveredRelic}
            onHover={setHoveredRelic}
            onPick={(relic) => {
              setHoveredRelic(undefined)
              setOpenRelic(relic)
            }}
          />
          <CandleLight flame={CANDLE_FLAME[fit.layout]} />
          <p
            className="absolute inset-x-0 m-0 h-[30px] text-center text-[15px] leading-[30px] text-amber-50 italic"
            style={{ zoom: tagZoom, bottom: captionLift(fit) }}
            aria-live="polite"
          >
            {/* Lifted over the phone's gesture bar it lies on the open book: a dark strip keeps it legible. */}
            <span className={IS_APP ? 'rounded bg-stone-950/75 px-3 py-1' : undefined}>
              {hovered
                ? CAPTIONS[hovered]
                : hoveredRelic
                  ? `${RELICS[hoveredRelic].name}: ${relicEffect(hoveredRelic).toLowerCase()}`
                  : IDLE_CAPTION}
            </span>
          </p>
        </CabinStage>
      </div>
      {openRelic && <RelicCard id={openRelic} onClose={() => setOpenRelic(undefined)} />}
      {isBookOpen && (
        <EncyclopediaBook place={bookPlace} onTurn={setBookPlace} onClose={closeBook} />
      )}
    </>
  )
}

type ObjectTagProps = {
  zoom: number
  left: string
  /** Down from the thing's top, in stage pixels; just above it when left out. */
  top?: number
  title: string
  note?: string
}

/** The paper label pinned over a thing on the desk. */
const ObjectTag = ({ zoom, left, top, title, note }: ObjectTagProps) => (
  <span
    className="cabin-tag absolute -top-3.5 flex flex-col items-center gap-0.5 rounded border border-amber-900/50 bg-[#f4e9cc] px-3.5 py-1.5 whitespace-nowrap shadow-[0_1px_3px_rgba(0,0,0,.25)]"
    style={{ left, zoom, ...(top !== undefined && { top: top / zoom }) }}
  >
    <span className="text-lg leading-6 font-semibold text-stone-900">{title}</span>
    {note && <span className="text-[13px] leading-4 text-stone-600 italic">{note}</span>}
  </span>
)

const Title = ({ subtitle }: { subtitle: string }) => (
  <header className="text-center">
    <h2 className="font-serif text-3xl font-bold tracking-wide text-[#5a3a1c] sm:text-4xl">
      Cargo &amp; Cannons
    </h2>
    <p className="mt-1 font-serif text-stone-600 italic">{subtitle}</p>
  </header>
)

type NewGameCardProps = {
  saved: GameState | undefined
  onStart: (setup: GameSetup) => void
  /** Back to the cabin. */
  onBack: () => void
}

const NewGameCard = ({ saved, onStart, onBack }: NewGameCardProps) => {
  useEscape(onBack)
  const [captainName, setCaptainName] = useState<string>(() => pickIdea(CAPTAIN_NAME_IDEAS, ''))
  const [shipName, setShipName] = useState<string>(() => pickIdea(SHIP_NAME_IDEAS, ''))
  const [startPort, setStartPort] = useState<PortId>(STARTING_PORT)
  return (
    <form
      className={`${PARCHMENT_CARD} flex flex-col gap-5 p-4 sm:p-8`}
      onSubmit={(event) => {
        event.preventDefault()
        onStart({ captainName, shipName, startPort })
      }}
    >
      <Title subtitle="Берег сховався в тумані. Куди візьмеш курс?" />
      <div className="grid gap-3 sm:grid-cols-2">
        <NameField
          label="Ім'я капітана"
          value={captainName}
          onChange={setCaptainName}
          onRoll={() => setCaptainName(pickIdea(CAPTAIN_NAME_IDEAS, captainName))}
          rollLabel="Підказати ім'я"
        />
        <NameField
          label="Назва корабля"
          value={shipName}
          onChange={setShipName}
          onRoll={() => setShipName(pickIdea(SHIP_NAME_IDEAS, shipName))}
          rollLabel="Підказати назву"
        />
      </div>
      <StartPortPicker chosen={startPort} onChoose={setStartPort} />
      <p className="text-xs text-stone-500">
        Скрізь однаково: {SHIP_TYPES[STARTING_SHIP_TYPE].name.toLowerCase()} із уламків,{' '}
        {formatDucats(STARTING_GOLD)} з острова і знайомі води навколо порту. Що ближчий порт, то
        легше возити припаси.
      </p>
      {/* Stays in sight while the port's description scrolls under it. */}
      <div className="sticky -bottom-[max(0.75rem,env(safe-area-inset-bottom))] -mx-4 -mb-4 flex flex-col gap-1.5 rounded-b-md border-t border-amber-900/20 bg-[#f4e9cc] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-bottom-[max(1.5rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:-mb-8 sm:px-8">
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <button type="submit" className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}>
            Взяти курс
          </button>
          <button type="button" onClick={onBack} className={`${INK_BUTTON} min-h-11 whitespace-nowrap`}>
            Назад
          </button>
        </div>
        {saved && (
          <p className={`text-center text-xs ${LOSS_TEXT}`}>
            Нова гра замінить збережену (капітан {saved.captain.name}, день {saved.day}).
          </p>
        )}
      </div>
    </form>
  )
}

type NameFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  onRoll: () => void
  rollLabel: string
}

const NameField = ({ label, value, onChange, onRoll, rollLabel }: NameFieldProps) => (
  <label className="flex flex-col gap-1">
    <span className="text-xs tracking-wide text-stone-500 uppercase">{label}</span>
    <span className="flex gap-2">
      <input
        type="text"
        value={value}
        maxLength={MAX_NAME_LENGTH}
        onChange={(event) => onChange(event.target.value)}
        className={`${INK_INPUT} min-w-0 flex-1 py-2! text-left! font-serif text-lg`}
        autoComplete="off"
        spellCheck={false}
      />
      <button
        type="button"
        onClick={onRoll}
        aria-label={rollLabel}
        title={rollLabel}
        className={`${INK_BUTTON} flex w-11 shrink-0 items-center justify-center px-0! text-xl`}
      >
        <DiceIcon />
      </button>
    </span>
  </label>
)

/** A die showing five, drawn in ink. */
const DiceIcon = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
    <rect
      x="3.5"
      y="3.5"
      width="17"
      height="17"
      rx="3"
      fill="#fbf5e4"
      stroke="#2f1e0f"
      strokeWidth="1.5"
    />
    {[
      [8, 8],
      [16, 8],
      [12, 12],
      [8, 16],
      [16, 16],
    ].map(([cx, cy]) => (
      <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.5" fill="#2f1e0f" />
    ))}
  </svg>
)
