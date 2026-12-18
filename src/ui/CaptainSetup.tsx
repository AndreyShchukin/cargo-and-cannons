import { useRef, useState } from 'react'
import { CAPTAIN_NAME_IDEAS, MAX_NAME_LENGTH, pickIdea, SHIP_NAME_IDEAS } from '../data/captain.ts'
import { GOODS } from '../data/goods.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import { SHIP_TYPES, STARTING_SHIP_TYPE } from '../data/ships.ts'
import { STARTING_GOLD } from '../data/player.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { START_PORTS, STARTING_PORT, type GameSetup, type GameState } from '../state/game.ts'
import { formatDucats } from './format.ts'
import { Coin, GoodIcon } from './GoodIcon.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import portrait from './captainArt/captain.webp'
import './captain.css'

type CaptainSetupProps = {
  saved: GameState | undefined
  onStart: (setup: GameSetup) => void
  onBack: () => void
}

export const CaptainSetup = ({ saved, onStart, onBack }: CaptainSetupProps) => {
  const [captainName, setCaptainName] = useState<string>(() => pickIdea(CAPTAIN_NAME_IDEAS, ''))
  const [shipName, setShipName] = useState<string>(() => pickIdea(SHIP_NAME_IDEAS, ''))
  const [startPort, setStartPort] = useState<PortId>(STARTING_PORT)
  const directory = useRef<HTMLDialogElement>(null)
  return (
    <div className="captain-setup">
      <div className="setup-desk">
        <form
          className="setup-book"
          aria-labelledby="captain-title"
          onSubmit={(event) => {
            event.preventDefault()
            onStart({ captainName, shipName, startPort })
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing) onBack()
          }}
        >
          <section className="setup-identity">
            <h1 id="captain-title" className="setup-heading">Новий капітан</h1>
            <img className="setup-portrait" src={portrait} alt="" draggable={false} />
            <div className="setup-names">
              <NameField
                label="Ім’я капітана"
                value={captainName}
                onChange={setCaptainName}
                onRoll={() => setCaptainName(pickIdea(CAPTAIN_NAME_IDEAS, captainName))}
                rollLabel="Підказати ім’я"
              />
              <NameField
                label="Назва корабля"
                value={shipName}
                onChange={setShipName}
                onRoll={() => setShipName(pickIdea(SHIP_NAME_IDEAS, shipName))}
                rollLabel="Підказати назву"
              />
            </div>
            <div className="setup-stores">
              <div>
                <span><ShipIcon /> Старий {SHIP_TYPES[STARTING_SHIP_TYPE].name.toLowerCase()}</span>
                <span><Coin className="setup-ducat" /> {formatDucats(STARTING_GOLD)}</span>
              </div>
              <p>Води навколо порту вже на карті</p>
            </div>
          </section>

          <Departure
            portId={startPort}
            onChoose={setStartPort}
            onBrowse={() => {
              directory.current?.showModal()
              directory.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
            }}
          />

          <footer className="setup-actions">
            <button type="button" onClick={onBack} className="setup-action setup-back">
              <span><Arrow back /> До каюти</span>
            </button>
            <div className="setup-sail">
              {saved && (
                <p id="replace-save" role="note">
                  Нова гра замінить збереження «{saved.captain.name}, день {saved.day}».
                </p>
              )}
              <button
                type="submit"
                className="setup-action"
                aria-describedby={saved ? 'replace-save' : undefined}
              >
                <span><Anchor /> Вийти в море</span>
              </button>
            </div>
          </footer>
        </form>
      </div>

      <dialog className="port-directory" aria-labelledby="ports-title" ref={directory}>
        <header>
          <h2 id="ports-title">Усі порти</h2>
          <p>Порівняй, що вигідно купити в кожній гавані</p>
          <button type="button" aria-label="Закрити список портів" onClick={() => directory.current?.close()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M6 18 18 6" /></svg>
          </button>
        </header>
        <div className="port-list">
          {START_PORTS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === startPort}
              onClick={() => {
                setStartPort(id)
                directory.current?.close()
              }}
            >
              <img loading="lazy" src={portArt(id)} alt="" />
              <span>
                <strong>{PORTS[id].name}</strong>
                <span>{STATES[PORT_STATE[id]].name}</span>
                <em>{PORTS[id].produces.map((good) => GOODS[good].name).join(' · ')}</em>
              </span>
              <Crest portId={id} />
            </button>
          ))}
        </div>
      </dialog>
    </div>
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
  <div className="setup-field">
    <label>
      <span>{label}</span>
      <input
        type="text"
        value={value}
        maxLength={MAX_NAME_LENGTH}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
    </label>
    <button type="button" onClick={onRoll} aria-label={rollLabel} title={rollLabel}>
      <DiceIcon />
    </button>
  </div>
)

const panoramas = import.meta.glob<string>('./captainArt/ports/*.webp', {
  eager: true, import: 'default',
})
const portArt = (id: PortId) => panoramas[`./captainArt/ports/${id}.webp`]

const Crest = ({ portId }: { portId: PortId }) => (
  <svg className="setup-crest" viewBox="-12 -13 24 26" aria-hidden="true">
    <CoatOfArms stateId={PORT_STATE[portId]} x={0} y={0} size={24} />
  </svg>
)

type DepartureProps = {
  portId: PortId
  onChoose: (id: PortId) => void
  onBrowse: () => void
}

const Departure = ({ portId, onChoose, onBrowse }: DepartureProps) => {
  const port = PORTS[portId]
  const index = START_PORTS.indexOf(portId)
  const step = (by: number) => {
    const id = START_PORTS[(index + by + START_PORTS.length) % START_PORTS.length]
    if (id) onChoose(id)
  }
  return (
    <section
      className="setup-departure"
      aria-labelledby="departure-title"
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') step(-1)
        if (event.key === 'ArrowRight') step(1)
      }}
    >
      <h2 id="departure-title" className="setup-heading">Порт відплиття</h2>
      <div className="setup-panorama">
        <img src={portArt(portId)} alt="" draggable={false} />
        <Crest portId={portId} />
      </div>
      <div className="setup-switch">
        <button type="button" aria-label="Попередній порт" onClick={() => step(-1)}><Arrow back /></button>
        <div aria-live="polite" aria-atomic="true">
          <h3 key={portId}>{port.name}</h3>
          <p>{STATES[PORT_STATE[portId]].name}</p>
        </div>
        <button type="button" aria-label="Наступний порт" onClick={() => step(1)}><Arrow /></button>
      </div>
      <div className="setup-goods" aria-live="polite" aria-atomic="true">
        <p>Вигідно купити</p>
        <div>
          {port.produces.map((good) => (
            <span key={good}><GoodIcon goodId={good} className="setup-good" /> {GOODS[good].name}</span>
          ))}
        </div>
      </div>
      <button className="setup-browse" type="button" aria-haspopup="dialog" onClick={onBrowse}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z" />
        </svg>
        Усі порти
      </button>
    </section>
  )
}

const ShipIcon = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
    <path d="M2 22q15 3 28-1l-5 6H7Zm13-2V3Q12 13 4 19Zm2-17v17l12-1Z" />
    <path d="M16 4q3-4 10 0l-10 2Z" fill="#8d321b" />
  </svg>
)

const Anchor = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="4" r="2.5" />
    <path d="M12 6v15 M7 10h10 M2.5 15Q6 21 12 21T21.5 15 M2 19v-5l5 2 M22 19v-5l-5 2" />
  </svg>
)

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
    <path d={back ? 'M14.5 5 7.5 12l7 7' : 'M9.5 5l7 7-7 7'} />
  </svg>
)

/** A die showing five, drawn in ink. */
const DiceIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect
      x="3.5"
      y="3.5"
      width="17"
      height="17"
      rx="3"
      fill="#fff0bf"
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
