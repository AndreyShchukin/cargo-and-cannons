import { useState, type CSSProperties } from 'react'
import { CAPTAIN_NAME_IDEAS, MAX_NAME_LENGTH, pickIdea, SHIP_NAME_IDEAS } from '../data/captain.ts'
import { GOODS } from '../data/goods.ts'
import { PORTS, type Port, type PortId } from '../data/ports.ts'
import { SHIP_TYPES, STARTING_SHIP_TYPE } from '../data/ships.ts'
import { STARTING_GOLD } from '../data/player.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { START_PORTS, STARTING_PORT, type GameSetup, type GameState } from '../state/game.ts'
import { formatDucats } from './format.ts'
import { CabinScene } from './CabinScene.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { MAP_CURSOR, PICK_CURSOR } from './map/cursors.ts'
import { INK_BUTTON, INK_INPUT, LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from './theme.ts'

type StartScreenProps = {
  /** The game kept in the browser, if there is one to go back to. */
  saved: GameState | undefined
  onContinue: () => void
  onStart: (setup: GameSetup) => void
}

const CURSORS = { '--cursor-quill': MAP_CURSOR, '--cursor-pick': PICK_CURSOR } as CSSProperties

export const StartScreen = ({ saved, onContinue, onStart }: StartScreenProps) => {
  const [isNewGame, setNewGame] = useState(false)
  return (
    <main className="themed-cursors fixed inset-0 overflow-hidden select-none" style={CURSORS}>
      <CabinScene
        saved={saved}
        onContinue={onContinue}
        onNewGame={() => setNewGame(true)}
        isSettingUp={isNewGame}
      />
      {isNewGame && (
        <div className="absolute inset-0 flex overflow-y-auto bg-black/55 p-3 backdrop-blur-sm select-text sm:p-6">
          <div className="m-auto w-full max-w-2xl">
            <NewGameCard saved={saved} onStart={onStart} onBack={() => setNewGame(false)} />
          </div>
        </div>
      )}
    </main>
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
