import { useCallback, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { CAPTAIN_NAME_IDEAS, MAX_NAME_LENGTH, pickIdea, SHIP_NAME_IDEAS } from '../data/captain.ts'
import { GOODS } from '../data/goods.ts'
import { PORTS, type Port, type PortId } from '../data/ports.ts'
import { SHIP_TYPES, STARTING_SHIP_TYPE } from '../data/ships.ts'
import { STARTING_GOLD } from '../data/player.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { START_PORTS, STARTING_PORT, type GameSetup, type GameState } from '../state/game.ts'
import { formatDucats } from './format.ts'
import {
  CabinStage,
  Candle,
  CandleLight,
  Coins,
  Dividers,
  DucatCoin,
  LogShipSketch,
  NamePlank,
  SeaChart,
  Tome,
} from './CabinScene.tsx'
import { CANDLE_FLAME, positionOf, tagZoomFor, useCabinFit, type CabinFit } from './cabinLayout.ts'
import { EncyclopediaBook } from './encyclopedia/EncyclopediaBook.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { MAP_CURSOR, PICK_CURSOR } from './map/cursors.ts'
import { placeName } from './useGame.ts'
import { INK_BUTTON, INK_INPUT, LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from './theme.ts'

type StartScreenProps = {
  /** The game kept in the browser, if there is one to go back to. */
  saved: GameState | undefined
  onContinue: () => void
  onStart: (setup: GameSetup) => void
}

const CURSORS = { '--cursor-quill': MAP_CURSOR, '--cursor-pick': PICK_CURSOR } as CSSProperties

type Hovered = 'ledger' | 'chart' | 'tome' | undefined

const CAPTIONS: Record<Exclude<Hovered, undefined>, string> = {
  ledger: 'Продовжити з того місця, де ти зупинився',
  chart: `Нова гра: старий ${SHIP_TYPES[STARTING_SHIP_TYPE].name.toLowerCase()}, ${formatDucats(STARTING_GOLD)} і чиста карта`,
  tome: 'Енциклопедія: кораблі, порти, товари й усі правила моря',
}
const IDLE_CAPTION = 'Обери річ на столі'

/**
 * The first screen: the merchant's cabin. The ship's log on the desk carries on with the
 * saved game, the sea chart signs on a new captain, the tome opens the encyclopedia.
 */
export const StartScreen = ({ saved, onContinue, onStart }: StartScreenProps) => {
  const [isNewGame, setNewGame] = useState(false)
  const fit = useCabinFit()
  return (
    <main className="themed-cursors fixed inset-0 overflow-hidden select-none" style={CURSORS}>
      {isNewGame ? (
        <>
          <CabinStage fit={fit}>
            <NamePlank style={positionOf(fit, 'plank')} />
            <Candle flame={CANDLE_FLAME[fit.layout]} />
            <CandleLight flame={CANDLE_FLAME[fit.layout]} />
          </CabinStage>
          <div className="absolute inset-0 flex overflow-y-auto bg-black/45 p-3 select-text sm:p-6">
            <div className="m-auto w-full max-w-2xl">
              <NewGameCard saved={saved} onStart={onStart} onBack={() => setNewGame(false)} />
            </div>
          </div>
        </>
      ) : (
        <Cabin fit={fit} saved={saved} onContinue={onContinue} onNewGame={() => setNewGame(true)} />
      )}
    </main>
  )
}

type CabinProps = {
  fit: CabinFit
  saved: GameState | undefined
  onContinue: () => void
  onNewGame: () => void
}

const Cabin = ({ fit, saved, onContinue, onNewGame }: CabinProps) => {
  const [hovered, setHovered] = useState<Hovered>(undefined)
  const [isBookOpen, setBookOpen] = useState(false)
  const tome = useRef<HTMLButtonElement>(null)
  const closeBook = useCallback((byKeyboard: boolean) => {
    setBookOpen(false)
    // After a tap the book must not stay lit, so only the keyboard gets its place back.
    if (byKeyboard) requestAnimationFrame(() => tome.current?.focus())
  }, [])
  const tagZoom = tagZoomFor(fit)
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
      <div inert={isBookOpen}>
        <CabinStage fit={fit}>
          <NamePlank style={positionOf(fit, 'plank')} />
          <button
            ref={tome}
            type="button"
            onClick={() => {
              setHovered(undefined)
              setBookOpen(true)
            }}
            aria-label="Енциклопедія: довідник гри"
            className={`cabin-obj ${hovered === 'tome' ? 'is-hovered' : ''}`}
            style={{ ...positionOf(fit, 'tome'), width: 134, height: 190 }}
            {...hoverHandlers('tome')}
          >
            <span className="cabin-lift cabin-tome block">
              <Tome />
            </span>
            <ObjectTag
              zoom={tagZoom}
              left={TOME_TAG_LEFT[fit.layout]}
              title="Енциклопедія"
              isAbove
            />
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
            <span className="cabin-lift cabin-chart block rounded-[3px] border border-[#8a5a2e] bg-[#f1e4c3] shadow-[0_26px_34px_rgba(0,0,0,.55)]">
              <SeaChart />
            </span>
            <ObjectTag zoom={tagZoom} left="70%" title="Нове плавання" note="Нова карта" />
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
          <Candle flame={CANDLE_FLAME[fit.layout]} />
          <Dividers style={positionOf(fit, 'dividers')} />
          <Coins style={positionOf(fit, 'coins')} />
          <Coins style={positionOf(fit, 'coins2')} few />
          <CandleLight flame={CANDLE_FLAME[fit.layout]} />
          <p
            className="absolute inset-x-0 bottom-0 m-0 h-[30px] text-center text-[15px] leading-[30px] text-amber-50 italic"
            style={{ zoom: tagZoom }}
            aria-live="polite"
          >
            {hovered ? CAPTIONS[hovered] : IDLE_CAPTION}
          </p>
        </CabinStage>
      </div>
      {isBookOpen && <EncyclopediaBook onClose={closeBook} />}
    </>
  )
}

/** The tome stands by the stage's edge: its label leans inward so a narrow screen shows it whole. */
const TOME_TAG_LEFT = { landscape: '30%', portrait: '72%' } as const

type ObjectTagProps = {
  zoom: number
  left: string
  title: string
  note?: string
  /** Standing on the thing's top edge instead of hanging over it. */
  isAbove?: boolean
}

/** The paper label pinned over a thing on the desk. */
const ObjectTag = ({ zoom, left, title, note, isAbove = false }: ObjectTagProps) => (
  <span
    className={`cabin-tag absolute ${isAbove ? 'bottom-full -mb-1.5' : '-top-3.5'} flex flex-col items-center gap-0.5 rounded border border-amber-900/50 bg-[#f4e9cc] px-3.5 py-1.5 whitespace-nowrap shadow-[0_1px_3px_rgba(0,0,0,.25)]`}
    style={{ left, zoom }}
  >
    <span className="text-lg leading-6 font-semibold text-stone-900">{title}</span>
    {note && <span className="text-[13px] leading-4 text-stone-600 italic">{note}</span>}
  </span>
)

const SMALL_CAPS = 'font-sans text-[10.4px] leading-[13px] tracking-[0.1em] text-stone-600'

/** The saved game, written up as the ship's log lying open on the desk. */
const ShipsLog = ({ saved }: { saved: GameState }) => {
  const atPort = saved.location.kind === 'port'
  return (
    <span className="cabin-lift cabin-book flex box-border rounded-md bg-[#5a1e10] p-2 shadow-[0_24px_30px_rgba(0,0,0,.6)]">
      <span className="flex min-w-0 flex-1 flex-col gap-1 rounded-l-[3px] bg-[#f4e9cc] p-3.5 shadow-[inset_-16px_0_16px_-12px_rgba(90,58,28,.5)]">
        <span className={SMALL_CAPS}>СУДНОВИЙ ЖУРНАЛ</span>
        <span className="text-sm leading-[17px] text-stone-600 italic">Капітан</span>
        <span className="truncate text-xl leading-6 font-bold text-stone-900">
          {saved.captain.name}
        </span>
        <LogShipSketch />
        <span className="truncate text-lg leading-[22px] font-bold text-[#5a3a1c] italic">
          «{saved.captain.shipName}»
        </span>
        <span className="text-sm leading-[18px] text-stone-700">
          {SHIP_TYPES[saved.ship.type].name}
        </span>
      </span>
      <span className="w-0.5 bg-[#8a5a2e]" />
      <span className="flex min-w-0 flex-1 flex-col gap-1 rounded-r-[3px] bg-[#efe1bd] bg-[repeating-linear-gradient(transparent_0_25px,rgba(90,60,32,.16)_25px_26px)] p-3.5 shadow-[inset_16px_0_16px_-12px_rgba(90,58,28,.5)]">
        <span className={SMALL_CAPS}>ОСТАННІЙ ЗАПИС</span>
        <span className="text-[28px] leading-[34px] font-bold text-stone-900 tabular-nums">
          День {saved.day}
        </span>
        <span className="truncate text-lg leading-6 font-semibold text-stone-800">
          {atPort ? '⚓' : '⛵'} {placeName(saved.location)}
        </span>
        <span className="text-sm leading-[18px] text-stone-600 italic">
          {atPort ? 'у гавані' : 'у морі'}
        </span>
        <span className="my-1.5 h-px bg-amber-900/40" />
        <span className={SMALL_CAPS}>СКАРБНИЦЯ</span>
        <span className="flex items-center gap-1.5 text-xl leading-[26px] font-bold whitespace-nowrap text-stone-900 tabular-nums">
          <DucatCoin />
          {formatDucats(saved.player.gold)}
        </span>
      </span>
    </span>
  )
}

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
      <Title subtitle="Новий капітан" />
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
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs tracking-wide text-stone-500 uppercase">
          Звідки починаєш
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {START_PORTS.map((portId) => (
            <PortChoice
              key={portId}
              portId={portId}
              isChosen={portId === startPort}
              onChoose={() => setStartPort(portId)}
            />
          ))}
        </div>
        <p className="text-xs text-stone-500">
          Скрізь однаково: старий {SHIP_TYPES[STARTING_SHIP_TYPE].name.toLowerCase()},{' '}
          {formatDucats(STARTING_GOLD)} і знайомі води навколо порту.
        </p>
      </fieldset>
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <button type="submit" className={`${SEAL_BUTTON} whitespace-nowrap`}>
            ⛵ Вийти в море
          </button>
          <button type="button" onClick={onBack} className={`${INK_BUTTON} whitespace-nowrap`}>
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

type PortChoiceProps = { portId: PortId; isChosen: boolean; onChoose: () => void }

const PortChoice = ({ portId, isChosen, onChoose }: PortChoiceProps) => {
  const port: Port = PORTS[portId]
  const stateId = PORT_STATE[portId]
  return (
    <button
      type="button"
      onClick={onChoose}
      aria-pressed={isChosen}
      className={`flex items-center gap-2 rounded border px-2 py-2 text-left transition-colors ${
        isChosen
          ? 'border-amber-900 bg-amber-900/15 shadow-inner'
          : 'border-amber-900/30 bg-[#fbf5e4]/60 hover:bg-[#fbf5e4]'
      }`}
    >
      <svg viewBox="-12 -13 24 26" className="h-9 w-8 shrink-0" aria-hidden="true">
        <CoatOfArms stateId={stateId} x={0} y={0} size={24} />
      </svg>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-serif font-bold text-stone-900">{port.name}</span>
        <span className="truncate text-xs text-stone-600">{STATES[stateId].name}</span>
        <span className="text-xs leading-tight text-stone-500">
          дешево: {port.produces.map((goodId) => GOODS[goodId].name.toLowerCase()).join(', ')}
        </span>
      </span>
    </button>
  )
}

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
