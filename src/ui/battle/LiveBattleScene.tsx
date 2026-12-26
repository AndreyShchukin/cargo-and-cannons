import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { onAwayChange } from '../../platform/app.ts'
import { isBackPress } from '../../platform/back.ts'
import { isSquadronShip, NPCS } from '../../data/fleet.ts'
import { REPAIR_SECONDS, SAIL_LEVELS, SHOT_KINDS, type ShotKind } from '../../data/liveBattle.ts'
import type { Side } from '../../engine/battle.ts'
import type { DeckBattle, Square } from '../../engine/deckBattle.ts'
import {
  BROADSIDES,
  gunsOn,
  alliesFighting,
  anyInArc,
  apartNeeded,
  asSeenBy,
  canBoard,
  canRepair,
  foeShips,
  isRunning,
  nearestFoe,
  onDeck,
  outOf,
  repairsLeft,
  reloadTime,
  startLive,
  stepLive,
  turnBetween,
  type Broadside,
  type FoeOut,
  type LiveBattle,
  type Party,
  type LiveSetup,
} from '../../engine/liveBattle.ts'
import type { LiveOutcome } from '../../state/game.ts'
import { soundBattle } from '../../audio/battleSounds.ts'
import { useSoundscape } from '../../audio/soundscape.ts'
import { BATTLE_SOUNDS, playSound, prepareSounds } from '../../audio/sounds.ts'
import { formatAmount } from '../format.ts'
import { NPC_LOOKS, usePlayerLook } from '../ships/shipLooks.ts'
import { PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import {
  ControlButton,
  FireButton,
  HelmIcon,
  PauseIcon,
  PlayIcon,
  SailControl,
  ShipPanel,
  ShotPicker,
  WindRose,
} from './battleControls.tsx'
import { DeckBoard } from './DeckBoard.tsx'
import type { DeckView } from './deckView.ts'
import { drawBattle, followCamera, type Camera } from './drawBattle.ts'
import {
  KEYS_DOWN,
  KEYS_LEFT,
  KEYS_PORT,
  KEYS_RIGHT,
  KEYS_STARBOARD,
  KEYS_UP,
  pointName,
  secondsOf,
} from './helmsman.ts'
import type { Battle3D } from './sea3d/battle3d.ts'

type LiveBattleSceneProps = {
  setup: LiveSetup
  /** What the card says as the battle opens: why it came to this. */
  opening: string
  onFinish: (outcome: LiveOutcome) => void
  /** Which way to show the sea before the player picks; 3D unless said otherwise. */
  view?: SeaView
}

/** The sea drawn flat, as on the chart, or in 3D with the ships standing up off the water. */
export type SeaView = '2d' | '3d'

/** The player's pick of how the battle is drawn, kept between battles. */
const VIEW_KEY = 'cargo-and-cannons.battle-view'

const savedView = (): SeaView | undefined => {
  try {
    const value = window.localStorage.getItem(VIEW_KEY)
    return value === '3d' || value === '2d' ? value : undefined
  } catch {
    return undefined
  }
}

const saveView = (view: SeaView): void => {
  try {
    window.localStorage.setItem(VIEW_KEY, view)
  } catch {
    // Private windows may refuse; the pick then lasts this battle only.
  }
}

/** Physics runs in steady steps whatever the screen's frame rate. */
const STEP = 1 / 60
/** A frame that took longer than this (a hidden tab, a stall) is not caught up. */
const MAX_FRAME = 0.1
/** The HUD under the canvas is redrawn this often, in milliseconds. */
const HUD_MS = 120
/** The last moments play out on the sea before the card comes up. */
const FINALE_SECONDS = 1.8

/** What the HUD shows, copied out of the battle a few times a second. */
type Hud = {
  hull: number
  maxHull: number
  sailors: number
  charges: number
  theirHull: number
  theirMaxHull: number
  theirSailors: number
  rigging: number
  theirRigging: number
  /** Which foe ship the right-hand panel shows: the nearest still fighting. */
  focus: number
  /** Every foe ship, when she sails with escorts: for the strip under the panel. */
  flotilla: readonly FlotillaShip[]
  /** Friends fighting beside us, and how many more wait in the harbour. */
  friends: readonly { name: string; hullShare: number }[]
  reserves: number
  shot: ShotKind
  /** What the nearest foe has loaded, when we know it (the lead's gunners only). */
  theirShot?: ShotKind | undefined
  sails: number
  /** Wind direction as seen from our deck, radians: 0 means it blows from dead ahead. */
  windFrom: number
  pointName: string
  reload: Record<Broadside, number>
  aimed: Record<Broadside, boolean>
  guns: Record<Broadside, number>
  /** Seconds until each broadside is loaded, ours and theirs; undefined for a side with no guns. */
  ourSeconds: Record<Broadside, number | undefined>
  theirSeconds: Record<Broadside, number | undefined>
  canBoard: boolean
  grapple?: 'us' | 'them' | undefined
  /** How the last boarding went, while it is still news. */
  boarding?: { by: 'us' | 'them'; carried: boolean } | undefined
  canRepair: boolean
  repairsLeft: number
  /** Share of the patch-up still to go, while the carpenters work. */
  repairing?: number | undefined
  /** Seconds the ships have been out of gunshot, and how many it takes to part. */
  apart: number
  apartNeeded: number
  foeRunning: boolean
  /** No broadside fired yet in the opening of the battle: the banner coaches. */
  coaching: boolean
}

type FlotillaShip = { hullShare: number; out?: FoeOut | undefined }

/** For this long, until the first broadside, the banner says what to do. */
const COACH_SECONDS = 60

/** Seconds a piece of news stays up on the screen. */
const NEWS_SECONDS = 3

const hudOf = (battle: LiveBattle): Hud => {
  const { us } = battle
  const focus = nearestFoe(battle) ?? 0
  const them = foeShips(battle)[focus] ?? battle.them
  const full = reloadTime(us)
  const windFrom = turnBetween(us.heading, battle.wind + Math.PI)
  return {
    hull: us.hull,
    maxHull: us.maxHull,
    sailors: us.sailors,
    charges: battle.chargesLeft,
    theirHull: them.hull,
    theirMaxHull: them.maxHull,
    theirSailors: them.sailors,
    rigging: us.rigging,
    theirRigging: them.rigging,
    focus,
    flotilla:
      battle.escorts.length === 0
        ? []
        : foeShips(battle).map((ship, index) => ({
            hullShare: Math.max(0, ship.hull / ship.maxHull),
            out: outOf(battle, index),
          })),
    friends: alliesFighting(battle).map(({ name, ship }) => ({
      name,
      hullShare: Math.max(0, ship.hull / ship.maxHull),
    })),
    reserves: battle.reserves?.length ?? 0,
    shot: battle.shot,
    theirShot: focus === 0 ? battle.theirShot : undefined,
    sails: us.sails,
    windFrom,
    pointName: pointName(Math.abs(windFrom)),
    reload: { port: us.reload.port / full, starboard: us.reload.starboard / full },
    aimed: { port: anyInArc(battle, 'port'), starboard: anyInArc(battle, 'starboard') },
    guns: {
      port: Math.min(gunsOn(us.cannons, 'port'), battle.chargesLeft),
      starboard: Math.min(gunsOn(us.cannons, 'starboard'), battle.chargesLeft),
    },
    ourSeconds: { port: secondsOf(us, 'port'), starboard: secondsOf(us, 'starboard') },
    theirSeconds: { port: secondsOf(them, 'port'), starboard: secondsOf(them, 'starboard') },
    canBoard: canBoard(battle),
    grapple: battle.grapple?.by,
    boarding:
      battle.lastBoarding && battle.time - battle.lastBoarding.at < NEWS_SECONDS
        ? battle.lastBoarding
        : undefined,
    canRepair: canRepair(battle),
    repairsLeft: repairsLeft(battle),
    repairing: battle.repairing === undefined ? undefined : battle.repairing / REPAIR_SECONDS,
    apart: battle.apartFor,
    apartNeeded: apartNeeded(battle),
    foeRunning: isRunning(asSeenBy(battle, focus)),
    coaching: battle.chargesUsed === 0 && battle.time < COACH_SECONDS,
  }
}

const outcomeOf = (battle: LiveBattle): LiveOutcome => {
  const enemy: Side = {
    hull: Math.max(0, Math.round(battle.them.hull)),
    cannons: battle.them.cannons,
    sailors: battle.them.sailors,
    rigging: battle.them.rigging,
  }
  return {
    end: battle.end ?? 'withdrew',
    hull: battle.us.hull,
    sailors: battle.us.sailors,
    chargesUsed: battle.chargesUsed,
    enemy,
    seconds: battle.time,
    ...(battle.prisoners && { prisoners: battle.prisoners }),
    ...(battle.drill && { drill: battle.drill }),
    ...(battle.escorts.length > 0 && {
      escorts: battle.escorts.map(({ out }) => out ?? 'afloat'),
      escortHulls: battle.escorts.map(({ ship }) => Math.max(0, Math.round(ship.hull))),
    }),
  }
}

const KEYS_BOARD = ['b', 'B', 'и', 'И']
const KEYS_REPAIR = ['r', 'R', 'к', 'К']
const KEYS_SHOT: Record<string, ShotKind> = { '1': 'round', '2': 'chain', '3': 'grape' }

/**
 * The battle fought at the helm, full screen: the sea on a canvas, the ship
 * steered with the helm buttons or the arrow keys, broadsides fired off
 * either beam. Our bow always points up the screen, so port is on the left.
 */
export const LiveBattleScene = ({ setup, opening, onFinish, view: initialView }: LiveBattleSceneProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const [view, setView] = useState<SeaView>(() => savedView() ?? initialView ?? '3d')
  /** The 3D view once its code has loaded and WebGL started; undefined draws the flat sea. */
  const sea3dRef = useRef<Battle3D | undefined>(undefined)
  const [sea3dReady, setSea3dReady] = useState(false)
  const [first] = useState(() => startLive(setup))
  const battleRef = useRef<LiveBattle>(first)
  const cameraRef = useRef<Camera | undefined>(undefined)
  const helmRef = useRef({
    left: false,
    right: false,
    fire: undefined as Broadside | undefined,
    board: false,
    repair: false,
  })
  const partyRef = useRef<Party>('all')
  const [party, setParty] = useState<Party>('all')
  const shotRef = useRef<ShotKind>(first.shot)
  const sailsRef = useRef(first.us.sails)
  const finishedRef = useRef(false)
  const [paused, setPaused] = useState(true)
  const [started, setStarted] = useState(false)
  const pausedRef = useRef(true)
  const [hud, setHud] = useState<Hud>(() => hudOf(first))
  /** The fight for the decks, while the ships are lashed: the board is drawn over the sea. */
  const [deck, setDeck] = useState<DeckBattle | undefined>(undefined)
  const shownDeckRef = useRef<DeckBattle | undefined>(undefined)
  /** In 3D the board's marks are drawn on the decks, and taps on the decks go back to the board. */
  const deckViewRef = useRef<DeckView | undefined>(undefined)
  const deckTapRef = useRef<((at: Square) => void) | undefined>(undefined)
  const showDeckView = useCallback((view: DeckView | undefined) => {
    deckViewRef.current = view
  }, [])
  const listenDeck = useCallback((tap: ((at: Square) => void) | undefined) => {
    deckTapRef.current = tap
  }, [])
  const onDecks = useMemo(() => ({ show: showDeckView, listen: listenDeck }), [showDeckView, listenDeck])
  const onFinishRef = useRef(onFinish)
  useEffect(() => {
    onFinishRef.current = onFinish
  }, [onFinish])
  const foeName = NPCS[setup.foe].name
  const foeKind = NPCS[setup.foe].kind
  const look = usePlayerLook()
  const foeNames = [foeName, ...(setup.escorts ?? []).map(({ name }) => name)]

  const setPause = useCallback((value: boolean) => {
    pausedRef.current = value
    setPaused(value)
  }, [])

  // In the phone app a fight waits for the captain to come back.
  useEffect(() => onAwayChange((away) => away && setPause(true)), [setPause])

  useSoundscape('battle', 'battle')
  useEffect(() => prepareSounds(BATTLE_SOUNDS), [])
  // Blades leave their sheaths as the captain calls to battle.
  useEffect(() => {
    if (started) playSound({ sound: 'drawSword', volume: 0.7 })
  }, [started])

  // The game loop: steady physics steps, one drawing per screen frame.
  useEffect(() => {
    const looks = { ours: look, theirs: NPC_LOOKS[foeKind] }
    let frame = 0
    let last = performance.now()
    let carry = 0
    let lastHud = 0
    let endedAt: number | undefined
    const tick = (now: number) => {
      const canvas = canvasRef.current
      const elapsed = Math.min(MAX_FRAME, (now - last) / 1000)
      last = now
      if (!pausedRef.current) carry += elapsed
      let battle = battleRef.current
      while (carry >= STEP) {
        carry -= STEP
        const helm = helmRef.current
        const rudder = (helm.right ? 1 : 0) - (helm.left ? 1 : 0)
        const before = battle
        battle = stepLive(
          battle,
          {
            rudder,
            sails: sailsRef.current,
            shot: shotRef.current,
            ...(helm.fire && { fire: helm.fire }),
            ...(helm.board && { board: true, party: partyRef.current }),
            ...(helm.repair && { repair: true }),
          },
          STEP,
        )
        soundBattle(before, battle)
        helm.fire = undefined
        helm.board = false
        helm.repair = false
        if (battle.end && endedAt === undefined) endedAt = battle.time
        if (battle.end) {
          // The sea runs on a little after the end so the last shots land and smoke clears.
          battle = { ...battle, time: battle.time + STEP }
        }
      }
      battleRef.current = battle
      const sea3d = sea3dRef.current
      const fade =
        endedAt === undefined ? 1 : Math.max(0, 1 - (battle.time - endedAt) / FINALE_SECONDS)
      if (sea3d && glRef.current) {
        const { clientWidth: width, clientHeight: height } = glRef.current
        cameraRef.current = followCamera(battle, cameraRef.current, width, height)
        sea3d.render({
          battle,
          camera: cameraRef.current,
          width,
          height,
          ratio: Math.min(1.75, window.devicePixelRatio || 1),
          looks,
          fade,
          deckView: deckViewRef.current,
        })
      } else if (canvas) {
        const ctx = canvas.getContext('2d')
        const { clientWidth: width, clientHeight: height } = canvas
        const ratio = Math.min(2, window.devicePixelRatio || 1)
        if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio)
        if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio)
        if (ctx) {
          ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
          cameraRef.current = followCamera(battle, cameraRef.current, width, height)
          drawBattle(ctx, battle, cameraRef.current, width, height, looks, fade)
        }
      }
      if (now - lastHud > HUD_MS) {
        lastHud = now
        setHud(hudOf(battle))
      }
      if (battle.grapple !== shownDeckRef.current) {
        shownDeckRef.current = battle.grapple
        setDeck(battle.grapple)
      }
      if (
        endedAt !== undefined &&
        battle.time - endedAt >= FINALE_SECONDS &&
        !finishedRef.current
      ) {
        finishedRef.current = true
        onFinishRef.current(outcomeOf(battle))
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // The loop reads everything else through refs; it starts once.
  }, [foeKind, look])

  // The 3D view's code loads only when it is picked, and falls back to the flat sea without WebGL.
  useEffect(() => {
    if (view !== '3d') return
    let cancelled = false
    let made: Battle3D | undefined
    import('./sea3d/battle3d.ts')
      .then(({ createBattle3D }) => {
        const gl = glRef.current
        const overlay = overlayRef.current
        if (cancelled || !gl || !overlay) return
        made = createBattle3D(gl, overlay)
        sea3dRef.current = made
        setSea3dReady(true)
      })
      .catch(() => {
        if (!cancelled) setView('2d')
      })
    return () => {
      cancelled = true
      sea3dRef.current = undefined
      setSea3dReady(false)
      made?.dispose()
    }
  }, [view])

  const toggleView = useCallback(() => {
    setView((now) => {
      const next = now === '3d' ? '2d' : '3d'
      saveView(next)
      return next
    })
  }, [])

  const changeSails = useCallback((by: number) => {
    sailsRef.current = Math.max(0, Math.min(SAIL_LEVELS.length - 1, sailsRef.current + by))
  }, [])

  const fire = useCallback((side: Broadside) => {
    helmRef.current.fire = side
  }, [])

  const board = useCallback(() => {
    helmRef.current.board = true
  }, [])

  const repair = useCallback(() => {
    helmRef.current.repair = true
  }, [])

  /** A move on the deck board: the sea battle takes the result, and the board redraws at once. */
  const playDeck = useCallback((change: (deck: DeckBattle) => DeckBattle): DeckBattle | undefined => {
    const before = battleRef.current
    let changed: DeckBattle | undefined
    const after = onDeck(before, (deck) => (changed = change(deck)))
    battleRef.current = after
    soundBattle(before, after)
    shownDeckRef.current = after.grapple
    setDeck(after.grapple)
    setHud(hudOf(after))
    return changed
  }, [])

  /** A tap on the 3D decks while the crews fight: the square under the finger goes to the board. */
  const tapDeck = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    const sea3d = sea3dRef.current
    const tap = deckTapRef.current
    if (!sea3d || !tap) return
    const box = event.currentTarget.getBoundingClientRect()
    const at = sea3d.pickSquare(event.clientX - box.left, event.clientY - box.top)
    if (at) tap(at)
  }, [])

  const toggleParty = useCallback(() => {
    const next: Party = partyRef.current === 'all' ? 'half' : 'all'
    partyRef.current = next
    setParty(next)
  }, [])

  const load = useCallback((shot: ShotKind) => {
    shotRef.current = shot
    setHud((hud) => ({ ...hud, shot }))
  }, [])

  // Keyboard: arrows or WASD steer and trim, Q and E fire, Escape or Space pauses.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const { key } = event
      if (KEYS_LEFT.includes(key)) helmRef.current.left = true
      else if (KEYS_RIGHT.includes(key)) helmRef.current.right = true
      else if (KEYS_UP.includes(key)) {
        if (!event.repeat) changeSails(1)
      } else if (KEYS_DOWN.includes(key)) {
        if (!event.repeat) changeSails(-1)
      } else if (KEYS_PORT.includes(key)) fire('port')
      else if (KEYS_STARBOARD.includes(key)) fire('starboard')
      else if (KEYS_SHOT[key]) load(KEYS_SHOT[key])
      else if (KEYS_BOARD.includes(key)) board()
      else if (KEYS_REPAIR.includes(key)) repair()
      else if (key === 'Escape' || key === ' ') {
        // The phone's Back button stops a fight but never starts it.
        if (isBackPress(event) && pausedRef.current) return
        if (!event.repeat) {
          setStarted(true)
          setPause(!pausedRef.current)
        }
      } else return
      event.preventDefault()
    }
    const up = (event: KeyboardEvent) => {
      if (KEYS_LEFT.includes(event.key)) helmRef.current.left = false
      if (KEYS_RIGHT.includes(event.key)) helmRef.current.right = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [board, changeSails, fire, load, repair, setPause])

  const hold = (which: 'left' | 'right') => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId)
      helmRef.current[which] = true
    },
    onPointerUp: () => {
      helmRef.current[which] = false
    },
    onPointerCancel: () => {
      helmRef.current[which] = false
    },
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
  })

  return (
    <div
      className="fixed inset-0 z-30 touch-none overflow-hidden bg-[#5f736d] font-serif select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Бій з ${foeName}`}
    >
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full ${sea3dReady ? 'invisible' : ''}`}
      />
      {view === '3d' && (
        <>
          <canvas
            ref={glRef}
            onPointerDown={tapDeck}
            className={`absolute inset-0 h-full w-full ${sea3dReady ? '' : 'invisible'}`}
          />
          <canvas
            ref={overlayRef}
            className={`pointer-events-none absolute inset-0 h-full w-full ${sea3dReady ? '' : 'invisible'}`}
          />
          {/* A soft vignette, like the edge of an old chart. */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(40,30,18,0.4))]" />
        </>
      )}

      {isSquadronShip(setup.foe) && (
        <div className="pointer-events-none absolute inset-0 bg-[#26365a] opacity-45 mix-blend-multiply" />
      )}

      <div
        className={`pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 safe-p-2 pb-2! ${deck ? 'invisible' : ''}`}
      >
        <div className="flex flex-col items-start gap-1">
          <ShipPanel
            title="Твій корабель"
            hull={hud.hull}
            maxHull={hud.maxHull}
            sailors={hud.sailors}
            rigging={hud.rigging}
            reload={hud.ourSeconds}
            extra={
              Number.isFinite(hud.charges) ? `Заряди ${formatAmount(hud.charges)}` : undefined
            }
          />
          {(hud.friends.length > 0 || hud.reserves > 0) && (
            <FriendsStrip friends={hud.friends} reserves={hud.reserves} />
          )}
        </div>
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          {/* Lashed together, the wind and the view switch matter little: the fight on deck has the room. */}
          {!deck && <WindRose windFrom={hud.windFrom} name={hud.pointName} />}
          <button
            type="button"
            onClick={() => {
              setStarted(true)
              setPause(!paused)
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-900/50 bg-[#f4e9cc]/90 text-stone-800 shadow"
            aria-label={paused ? 'Продовжити бій' : 'Пауза'}
          >
            {paused ? <PlayIcon /> : <PauseIcon />}
          </button>
          <button
            type="button"
            hidden={deck !== undefined}
            onClick={toggleView}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-900/50 bg-[#f4e9cc]/90 font-sans text-xs font-bold text-stone-800 shadow"
            aria-label={view === '3d' ? 'Пласка карта бою' : 'Бій у 3D'}
            title={view === '3d' ? 'Пласка карта бою' : 'Бій у 3D'}
          >
            {view === '3d' ? '2D' : '3D'}
          </button>
        </div>
        <div className="flex flex-col items-end gap-1">
          <ShipPanel
            title={capitalized(foeNames[hud.focus] ?? foeName)}
            hull={hud.theirHull}
            maxHull={hud.theirMaxHull}
            sailors={hud.theirSailors}
            rigging={hud.theirRigging}
            reload={hud.theirSeconds}
            {...(hud.theirShot && { shot: hud.theirShot })}
            isFoe
          />
          {hud.flotilla.length > 0 && (
            <FlotillaStrip ships={hud.flotilla} names={foeNames} focus={hud.focus} />
          )}
        </div>
      </div>

      <div
        className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 safe-p-2 pt-2! ${deck ? 'invisible' : ''}`}
      >
        <div className="flex flex-col items-center gap-2">
          <SailControl level={hud.sails} onChange={changeSails} />
          <div className="flex gap-2">
            <ControlButton label="Кермо ліворуч" {...hold('left')}>
              <HelmIcon flip />
            </ControlButton>
            <ControlButton label="Кермо праворуч" {...hold('right')}>
              <HelmIcon />
            </ControlButton>
          </div>
        </div>
        <RepairButton
          hidden={deck !== undefined}
          canRepair={hud.canRepair}
          left={hud.repairsLeft}
          working={hud.repairing}
          onRepair={repair}
        />
        <div className="flex flex-col items-center gap-2">
          <ShotPicker kinds={SHOT_KINDS} shot={hud.shot} onPick={load} />
          <div className="flex gap-2">
            {BROADSIDES.map((side) => (
              <FireButton
                key={side}
                side={side}
                reload={hud.reload[side]}
                seconds={hud.ourSeconds[side]}
                aimed={hud.aimed[side]}
                guns={hud.guns[side]}
                onFire={() => fire(side)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))+9.5rem)] flex flex-col items-center gap-2 px-2 sm:bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))+8.5rem)]">
        {hud.canBoard && !deck && (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggleParty}
              aria-label={party === 'all' ? 'На абордаж ідуть усі. Змінити на половину' : 'На абордаж іде половина. Змінити на всіх'}
              title="Хто йде на абордаж: усі або половина (якщо половину відкинуть, решта переріже канати)"
              className={`${PARCHMENT_CARD} flex h-12 items-center gap-1 rounded-full px-3 font-sans text-sm font-semibold whitespace-nowrap text-stone-800 shadow-lg shadow-black/30 active:scale-95`}
            >
              <CrewIcon />
              {party === 'all' ? 'Усі' : 'Половина'}
            </button>
            <button
              type="button"
              onPointerDown={(event) => {
                event.preventDefault()
                board()
              }}
              className={`${SEAL_BUTTON} flex items-center gap-2 rounded-full border-2 border-amber-200 px-5 py-3 text-lg whitespace-nowrap shadow-lg shadow-black/40`}
            >
              <BoardIcon />
              На абордаж!
            </button>
          </div>
        )}
      </div>

      {deck && (
        <DeckBoard
          key={`${deck.by}:${deck.with}:${deck.mustered.us}:${deck.mustered.them}`}
          deck={deck}
          foeName={foeNames[deck.with] ?? foeName}
          onDeck={playDeck}
          decks={sea3dReady ? onDecks : undefined}
        />
      )}

      {/* On a narrow screen the squadron's list hangs below the foe panel: the banner goes under it. */}
      <div
        className={`pointer-events-none absolute inset-x-0 flex justify-center px-2 ${hud.flotilla.length > 0 || hud.friends.length > 0 ? 'top-[calc(max(0.5rem,env(safe-area-inset-top))+12.75rem)] sm:top-[calc(max(0.5rem,env(safe-area-inset-top))+8.5rem)]' : 'top-[calc(max(0.5rem,env(safe-area-inset-top))+8.5rem)]'}`}
      >
        <Banner hud={hud} />
      </div>

      {paused && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-900/35 safe-p-3 sm:safe-p-4">
          <section
            className={`${PARCHMENT_CARD} flex max-h-full w-full max-w-md flex-col gap-3 px-4 py-4 text-center`}
          >
            <h2 className="text-xl font-bold text-stone-900">{started ? 'Пауза' : 'До бою!'}</h2>
            {!started && <p className="text-stone-700 italic">{opening}</p>}
            <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto text-left font-sans text-sm text-stone-700">
              <li>
                <b>Кермо</b> повертає корабель. Проти вітру він ледве рухається, найшвидше йде, коли
                вітер збоку або ззаду.
              </li>
              <li>
                <b>Вітрила</b>: більше вітрил означає більшу швидкість.
              </li>
              <li>
                <b>Залп</b> б’є лівим чи правим бортом. Сектор світиться золотом, коли ворог у ньому
                і гармати заряджені.
              </li>
              <li>
                <b>Ядра</b> б’ють корпус і летять найдалі. <b>Книпелі</b> рвуть вітрила, і ворог
                сповільнюється. <b>Картеч</b> косить команду, але лише зблизька.
              </li>
              <li>
                <b>Абордаж</b>: підійди впритул і тисни «На абордаж!». Бій на палубах іде по ходах:
                розстав до 12 людей на своїй палубі, далі кожен у свою чергу йде, рубає шаблею
                або раз стріляє з пістоля. Бочки й мішки заважають цілитись, щогли й скрині
                закривають постріл. Хто впав, того заміняють з резерву. Можна послати всіх або
                половину: якщо половину відкинуть, решта переріже канати і бій на морі триває.
                Ворог теж може кинутися на абордаж, коли тебе потріпає.
              </li>
              <li>
                <b>Латати</b>: теслярі кілька секунд латають корпус і вітрила, гармати тим часом
                мовчать. Лише кілька разів за бій.
              </li>
              {setup.allies && (
                <li>
                  <b>Союзники</b> правлять самі й б’ють найближчого ворога. Хто втратить дві третини
                  корпусу, відходить, а з гавані виходить наступний.
                </li>
              )}
              <li>
                Потопи ворога, візьми його на абордаж або відірвися: протримайся поза пострілом,
                поки не скінчиться відлік.
              </li>
              <li className="hidden text-stone-500 sm:list-item">
                Клавіші: ← → або A D кермо, ↑ ↓ або W S вітрила, Q і E залпи, 1 2 3 заряди, B
                абордаж, R латати, пробіл пауза.
              </li>
            </ul>
            <button
              type="button"
              autoFocus
              onClick={() => {
                setStarted(true)
                setPause(false)
              }}
              className={`${SEAL_BUTTON} mx-auto w-44 shrink-0`}
            >
              {started ? 'Продовжити' : 'До бою!'}
            </button>
          </section>
        </div>
      )}
    </div>
  )
}

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

const OUT_MARKS = { sunk: 'на дні', captured: 'взято', fled: 'втік' } as const satisfies Record<
  FoeOut,
  string
>

/** The whole enemy squadron under the foe panel: a thin hull bar for each ship, struck through once she is out. */
const FlotillaStrip = ({
  ships,
  names,
  focus,
}: {
  ships: readonly FlotillaShip[]
  names: readonly string[]
  focus: number
}) => (
  <ul
    className={`${PARCHMENT_CARD} flex w-[min(11rem,36vw)] flex-col gap-0.5 px-2 py-1 font-sans text-[11px] text-stone-700`}
    aria-label="Ворожа ескадра"
  >
    {ships.map((ship, index) => (
      <li
        key={names[index] ?? index}
        className={`flex items-center gap-1 ${ship.out ? 'text-stone-400 line-through' : ''} ${index === focus && !ship.out ? 'font-semibold text-stone-900' : ''}`}
      >
        <span className="min-w-0 flex-1 truncate">{shortName(names[index] ?? '')}</span>
        {ship.out ? (
          <span className="shrink-0 no-underline">{OUT_MARKS[ship.out]}</span>
        ) : (
          <span className="h-1.5 w-10 shrink-0 overflow-hidden rounded-full bg-stone-300/80">
            <span
              className="block h-full rounded-full bg-[#8a3a1e]"
              style={{ width: `${Math.round(ship.hullShare * 100)}%` }}
            />
          </span>
        )}
      </li>
    ))}
  </ul>
)

/** Our friends under our own panel, with how many more can still come out. */
const FriendsStrip = ({ friends, reserves }: Pick<Hud, 'friends' | 'reserves'>) => (
  <ul
    className={`${PARCHMENT_CARD} flex w-[min(11rem,36vw)] flex-col gap-0.5 px-2 py-1 font-sans text-[11px] text-stone-700`}
    aria-label="Союзники"
  >
    {friends.map(({ name, hullShare }) => (
      <li key={name} className="flex items-center gap-1">
        <span className="min-w-0 flex-1 truncate">{shortName(name)}</span>
        <span className="h-1.5 w-10 shrink-0 overflow-hidden rounded-full bg-stone-300/80">
          <span
            className="block h-full rounded-full bg-[#b58a34]"
            style={{ width: `${Math.round(hullShare * 100)}%` }}
          />
        </span>
      </li>
    ))}
    {reserves > 0 && <li>Ще в гавані: {reserves}</li>}
  </ul>
)

/** «фрегат «Тигр»» → «Тигр»: the name alone, where room is short. */
const shortName = (name: string): string => name.match(/«(.+)»/)?.[1] ?? name

/** What is happening that the captain must know: a boarding, its outcome, or ships drawing apart. */
const Banner = ({ hud }: { hud: Hud }) => {
  const text = bannerText(hud)
  if (!text) return null
  return (
    <p
      className={`${PARCHMENT_CARD} max-w-sm rounded-full px-4 py-1.5 text-center text-sm font-semibold text-balance text-stone-900`}
      role="status"
    >
      {text}
    </p>
  )
}

const bannerText = (hud: Hud): string | undefined => {
  // The deck panel tells the fight for the deck itself.
  if (hud.grapple) return undefined
  if (hud.boarding && !hud.boarding.carried)
    return hud.boarding.by === 'us' ? 'Твоїх абордажників відкинули' : 'Абордаж відбито!'
  if (hud.repairing !== undefined) return 'Теслярі латають пробоїни…'
  if (hud.apart > 1) {
    const left = Math.max(0, Math.ceil(hud.apartNeeded - hud.apart))
    return hud.foeRunning ? `Ворог відривається: ${left} с` : `Відриваєшся: ${left} с`
  }
  if (hud.coaching) {
    if (hud.aimed.port || hud.aimed.starboard)
      return `Ворог у секторі: тисни ${hud.aimed.port ? 'лівий' : 'правий'} залп!`
    return 'Кермом постав ворога в сектор борту'
  }
  return undefined
}

type RepairButtonProps = {
  hidden?: boolean
  canRepair: boolean
  left: number
  working: number | undefined
  onRepair: () => void
}

/** Sets the carpenters to work; shows how many patch-ups are left and how far along this one is. */
const RepairButton = ({ hidden, canRepair, left, working, onRepair }: RepairButtonProps) => {
  const done = working === undefined ? 0 : Math.round((1 - working) * 360)
  return (
    <button
      type="button"
      onClick={onRepair}
      disabled={!canRepair}
      aria-label={`Латати пробоїни, лишилося ${left}`}
      title="Латати (R)"
      className={`relative mb-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-amber-950/60 bg-[#f4e9cc]/90 text-stone-800 shadow-lg shadow-black/30 active:scale-95 disabled:opacity-45 ${hidden ? 'invisible' : ''}`}
      style={
        working === undefined
          ? undefined
          : {
              backgroundImage: `conic-gradient(rgba(122,74,34,0.45) ${done}deg, transparent ${done}deg)`,
            }
      }
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
        <path d="M14 4 l6 6 l-3 3 l-6 -6 Z" fill="currentColor" />
        <path d="M12 9 L4 17 l3 3 l8 -8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
      <span className="absolute -bottom-1 rounded-full bg-[#f4e9cc] px-1.5 font-sans text-[11px] font-semibold text-stone-800 tabular-nums">
        {left}
      </span>
    </button>
  )
}

const BoardIcon = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M5 19 L17 7 M15 5 L19 9" />
      <path d="M19 19 L7 7 M9 5 L5 9" />
    </g>
  </svg>
)

const CrewIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
    <g fill="currentColor">
      <circle cx="8" cy="8" r="3" />
      <circle cx="16" cy="8" r="3" />
      <path d="M2.5 19 C3 14.5 13 14.5 13.5 19 Z" />
      <path d="M10.5 19 C11 14.5 21 14.5 21.5 19 Z" />
    </g>
  </svg>
)

