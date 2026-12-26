import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { onAwayChange } from '../../platform/app.ts'
import { isBackPress } from '../../platform/back.ts'
import { ARMS } from '../../data/kraken.ts'
import { SAIL_LEVELS } from '../../data/liveBattle.ts'
import { ourBroadside } from '../../audio/battleSounds.ts'
import { playBellow, playSurge } from '../../audio/kraken.ts'
import { BATTLE_SOUNDS, playSound, prepareSounds } from '../../audio/sounds.ts'
import { useSoundscape } from '../../audio/soundscape.ts'
import {
  armsLost,
  clearing,
  grippingArm,
  krakenAimed,
  lashOf,
  startKraken,
  stepKraken,
  type KrakenFight,
  type KrakenNews,
  type KrakenSetup,
  type KrakenShot,
} from '../../engine/kraken.ts'
import {
  BROADSIDES,
  gunsOn,
  reloadTime,
  turnBetween,
  type Broadside,
} from '../../engine/liveBattle.ts'
import { formatAmount } from '../format.ts'
import { usePlayerLook } from '../ships/shipLooks.ts'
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
import type { Kraken3D } from './sea3d/kraken3d.ts'

type KrakenSceneProps = {
  setup: KrakenSetup
  opening: string
  onFinish: (fight: KrakenFight) => void
  /** The way out where the device cannot draw the fight. */
  onCannotShow?: () => void
}

const STEP = 1 / 60
/** A frame that took longer than this (a hidden tab, a stall) is not caught up. */
const MAX_FRAME = 0.1
const HUD_MS = 100
/** The last moments play out before the card comes up: longer when the beast sinks. */
const FINALE_SECONDS = { slain: 5, beaten: 2, escaped: 1.5 } as const
/** Seconds a piece of news stays up. */
const NEWS_SECONDS = 2.2

const SHOTS = ['chain', 'round'] as const satisfies readonly KrakenShot[]
const KEYS_CHOP = ['f', 'F', 'а', 'А']
const KEYS_SHOT: Record<string, KrakenShot> = { '1': 'chain', '2': 'round' }

type Hud = {
  hull: number
  maxHull: number
  sailors: number
  rigging: number
  sails: number
  charges: number
  windFrom: number
  pointName: string
  shot: KrakenShot
  reload: Record<Broadside, number>
  seconds: Record<Broadside, number | undefined>
  aimed: Record<Broadside, boolean>
  guns: Record<Broadside, number>
  armsLost: number
  headShare: number
  headUp: boolean
  /** How much of the gripping arm is still to cut; undefined with nothing on the ship. */
  gripLeft?: number | undefined
  /** The tip is drawn back over the deck: time to lie flat. */
  isLashing: boolean
  chopping: boolean
  clearing?: number | undefined
  rearing: boolean
  news?: KrakenNews | undefined
  early: boolean
}

const hudOf = (fight: KrakenFight): Hud => {
  const { us, time } = fight
  const grip = grippingArm(fight)
  const full = reloadTime(us) * fight.prowess.reload
  const windFrom = turnBetween(us.heading, fight.wind + Math.PI)
  return {
    hull: us.hull,
    maxHull: us.maxHull,
    sailors: us.sailors,
    rigging: us.rigging,
    sails: us.sails,
    charges: fight.chargesLeft,
    windFrom,
    pointName: pointName(Math.abs(windFrom)),
    shot: fight.shot,
    reload: { port: us.reload.port / full, starboard: us.reload.starboard / full },
    seconds: { port: secondsOf(us, 'port'), starboard: secondsOf(us, 'starboard') },
    aimed: krakenAimed(fight),
    guns: {
      port: Math.min(gunsOn(us.cannons, 'port'), fight.chargesLeft),
      starboard: Math.min(gunsOn(us.cannons, 'starboard'), fight.chargesLeft),
    },
    armsLost: armsLost(fight),
    headShare: fight.head.health / fight.head.maxHealth,
    headUp: fight.head.state === 'up' || fight.head.state === 'rising',
    gripLeft: grip && Math.max(0, grip.health / fight.armHealth),
    isLashing: grip !== undefined && lashOf(grip, time) > 0,
    chopping: fight.chopping,
    clearing: clearing(fight),
    rearing: fight.arms.some(({ state }) => state === 'rearing'),
    news: fight.news.findLast(({ at }) => time - at < NEWS_SECONDS),
    early: fight.chargesUsed === 0 && time < 30,
  }
}

/** What the last step brought, heard. */
const playSounds = (before: KrakenFight, after: KrakenFight): void => {
  for (const side of BROADSIDES)
    if (after.us.reload[side] > before.us.reload[side])
      ourBroadside(after.chargesUsed - before.chargesUsed, after.shot, side).forEach(playSound)
  for (const [i, arm] of after.arms.entries()) {
    if (arm.state === 'rising' && before.arms[i]?.state !== 'rising') playSurge(0.5)
  }
  for (const { kind, at } of after.news) {
    if (at <= before.time) continue
    if (kind === 'slam' || kind === 'bitten') {
      playSurge(1)
      playSound({ sound: 'hullHit' })
    } else if (kind === 'missed') playSurge(0.8)
    else if (kind === 'surfaced') playBellow(1)
    else if (kind === 'severed') playBellow(0.5)
    else if (kind === 'seized' || kind === 'swept') playSound({ sound: 'fall' })
  }
  if (after.chopping && Math.floor(after.time * 3) > Math.floor(before.time * 3)) playSound({ sound: 'slash', volume: 0.5 })
  if (after.end && !before.end) {
    if (after.end === 'slain') playSound({ sound: 'cheer' })
    playBellow(1)
  }
}

/** The fight with the Kraken, full screen: our ship from over the stern, its arms about her. */
export const KrakenScene = ({ setup, opening, onFinish, onCannotShow }: KrakenSceneProps) => {
  /** The colours the captain came out under; they do not change in a fight. */
  const lookRef = useRef(usePlayerLook())
  const glRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Kraken3D | undefined>(undefined)
  const [first] = useState(() => startKraken(setup))
  const fightRef = useRef(first)
  const [hud, setHud] = useState(() => hudOf(first))
  const [ready, setReady] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [paused, setPaused] = useState(true)
  const [started, setStarted] = useState(false)
  const pausedRef = useRef(true)
  const sailsRef = useRef(first.us.sails)
  const shotRef = useRef<KrakenShot>(first.shot)
  const helmRef = useRef({
    left: false,
    right: false,
    chop: false,
    fire: undefined as Broadside | undefined,
    mark: undefined as number | undefined,
  })
  const onFinishRef = useRef(onFinish)
  useEffect(() => {
    onFinishRef.current = onFinish
  }, [onFinish])

  useSoundscape('battle', 'battle')
  useEffect(() => prepareSounds(BATTLE_SOUNDS), [])

  const setPause = useCallback((value: boolean) => {
    pausedRef.current = value
    setPaused(value)
  }, [])

  // In the phone app a fight waits for the captain to come back.
  useEffect(() => onAwayChange((away) => away && setPause(true)), [setPause])

  useEffect(() => {
    let cancelled = false
    let made: Kraken3D | undefined
    import('./sea3d/kraken3d.ts')
      .then(({ createKraken3D }) => {
        const gl = glRef.current
        const overlay = overlayRef.current
        if (cancelled || !gl || !overlay) return
        made = createKraken3D(gl, overlay)
        sceneRef.current = made
        setReady('ready')
      })
      .catch(() => {
        if (!cancelled) setReady('failed')
      })
    return () => {
      cancelled = true
      sceneRef.current = undefined
      made?.dispose()
    }
  }, [])

  // The game loop: steady steps, one drawing per screen frame.
  useEffect(() => {
    let frame = 0
    let last = performance.now()
    let carry = 0
    let lastHud = 0
    let endedAt: number | undefined
    const tick = (now: number) => {
      const elapsed = Math.min(MAX_FRAME, (now - last) / 1000)
      last = now
      if (!pausedRef.current) carry += elapsed
      let fight = fightRef.current
      while (carry >= STEP) {
        carry -= STEP
        const helm = helmRef.current
        const before = fight
        fight = stepKraken(
          fight,
          {
            rudder: (helm.right ? 1 : 0) - (helm.left ? 1 : 0),
            sails: sailsRef.current,
            shot: shotRef.current,
            chop: helm.chop,
            ...(helm.fire && { fire: helm.fire }),
            ...(helm.mark !== undefined && { mark: helm.mark }),
          },
          STEP,
        )
        helm.fire = undefined
        helm.mark = undefined
        playSounds(before, fight)
        if (fight.end) {
          endedAt ??= fight.time
          fight = { ...fight, time: fight.time + STEP }
        }
      }
      fightRef.current = fight
      const gl = glRef.current
      if (sceneRef.current && gl) {
        sceneRef.current.render({
          fight,
          width: gl.clientWidth,
          height: gl.clientHeight,
          ratio: Math.min(1.75, window.devicePixelRatio || 1),
          look: lookRef.current,
        })
      }
      if (now - lastHud > HUD_MS) {
        lastHud = now
        setHud(hudOf(fight))
      }
      if (fight.end && endedAt !== undefined && fight.time - endedAt >= FINALE_SECONDS[fight.end]) {
        onFinishRef.current(fight)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  const changeSails = useCallback((by: number) => {
    sailsRef.current = Math.max(0, Math.min(SAIL_LEVELS.length - 1, sailsRef.current + by))
  }, [])

  const load = useCallback((shot: KrakenShot) => {
    shotRef.current = shot
    setHud((now) => ({ ...now, shot }))
  }, [])

  // Arrows or WASD steer and trim, Q and E fire, F held down swings the axes, space pauses.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const { key } = event
      const helm = helmRef.current
      if (KEYS_LEFT.includes(key)) helm.left = true
      else if (KEYS_RIGHT.includes(key)) helm.right = true
      else if (KEYS_CHOP.includes(key)) helm.chop = true
      else if (KEYS_UP.includes(key)) {
        if (!event.repeat) changeSails(1)
      } else if (KEYS_DOWN.includes(key)) {
        if (!event.repeat) changeSails(-1)
      } else if (KEYS_PORT.includes(key)) helm.fire = 'port'
      else if (KEYS_STARBOARD.includes(key)) helm.fire = 'starboard'
      else if (KEYS_SHOT[key]) load(KEYS_SHOT[key])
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
    const up = ({ key }: KeyboardEvent) => {
      const helm = helmRef.current
      if (KEYS_LEFT.includes(key)) helm.left = false
      if (KEYS_RIGHT.includes(key)) helm.right = false
      if (KEYS_CHOP.includes(key)) helm.chop = false
    }
    const letGo = () => {
      Object.assign(helmRef.current, { left: false, right: false, chop: false })
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', letGo)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', letGo)
    }
  }, [changeSails, load, setPause])

  const hold = (which: 'left' | 'right' | 'chop') => ({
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

  const isHeld = hud.gripLeft !== undefined
  // The axes may be let go by the arm being cut through, not by the finger.
  useEffect(() => {
    if (!isHeld) helmRef.current.chop = false
  }, [isHeld])

  return (
    <div
      className="fixed inset-0 z-30 touch-none overflow-hidden bg-[#7d8d86] font-serif select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Битва з Кракеном"
    >
      <canvas
        ref={glRef}
        onPointerDown={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          helmRef.current.mark = sceneRef.current?.pickArm(
            event.clientX - box.left,
            event.clientY - box.top,
          )
        }}
        className="absolute inset-0 h-full w-full"
      />
      <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(20,24,24,0.55))]" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 safe-p-2 pb-2!">
        <ShipPanel
          title="Твій корабель"
          hull={hud.hull}
          maxHull={hud.maxHull}
          sailors={hud.sailors}
          rigging={hud.rigging}
          reload={hud.seconds}
          extra={Number.isFinite(hud.charges) ? `Заряди ${formatAmount(hud.charges)}` : undefined}
        />
        <div className="pointer-events-auto flex flex-col items-center gap-2 short:flex-row">
          <WindRose windFrom={hud.windFrom} name={hud.pointName} />
          <button
            type="button"
            onClick={() => {
              setStarted(true)
              setPause(!paused)
            }}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-900/50 bg-[#f4e9cc]/90 text-stone-800 shadow"
            aria-label={paused ? 'Продовжити бій' : 'Пауза'}
          >
            {paused ? <PlayIcon /> : <PauseIcon />}
          </button>
        </div>
        <BeastPanel lost={hud.armsLost} headShare={hud.headShare} isUp={hud.headUp} />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-[calc(max(0.5rem,env(safe-area-inset-top))+8.75rem)] flex justify-center px-2 short:top-[calc(max(0.5rem,env(safe-area-inset-top))+4.75rem)]">
        <Banner hud={hud} />
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 safe-p-2 pt-2!">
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
        <div className="flex flex-col items-center gap-2">
          <ShotPicker kinds={SHOTS} shot={hud.shot} onPick={load} />
          <div className="flex gap-2">
            {BROADSIDES.map((side) => (
              <FireButton
                key={side}
                side={side}
                reload={hud.reload[side]}
                seconds={hud.seconds[side]}
                aimed={hud.aimed[side]}
                guns={hud.guns[side]}
                onFire={() => {
                  helmRef.current.fire = side
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {hud.gripLeft !== undefined && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))+8.5rem)] flex justify-center sm:bottom-[max(0.75rem,env(safe-area-inset-bottom))]">
          <ChopButton
            left={hud.gripLeft}
            isLashing={hud.isLashing}
            chopping={hud.chopping}
            handlers={hold('chop')}
          />
        </div>
      )}

      {paused && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-900/40 safe-p-3 sm:safe-p-4">
          <section
            className={`${PARCHMENT_CARD} flex max-h-full w-full max-w-md flex-col gap-3 px-4 py-4 text-center`}
          >
            <h2 className="text-xl font-bold text-stone-900">{started ? 'Пауза' : 'Кракен!'}</h2>
            {!started && <p className="text-stone-700 italic">{opening}</p>}
            <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto text-left font-sans text-sm text-stone-700">
              <li>
                <b>Щупальця</b> перебивай залпами. Книпелі ріжуть їх найкраще. Торкнись щупальця,
                щоб канонири цілились саме в нього.
              </li>
              <li>
                <b>Удар</b>: смуга на воді показує, куди впаде щупальце. Відверни корабель убік.
              </li>
              <li>
                <b>Захоплення</b>: тримай «Рубати», а коли щупальце замахнеться над палубою,
                відпусти, і команда заляже.
              </li>
              <li>
                <b>Голова</b> виринає, коли відрубано два щупальця. Бий у неї ядрами: лише так можна
                вбити Кракена. Не підходь до дзьоба.
              </li>
              <li>Можна й відступити: відійди подалі, і він залишить тебе.</li>
              <li className="hidden text-stone-500 sm:list-item">
                Клавіші: ← → або A D кермо, ↑ ↓ або W S вітрила, Q і E залпи, F рубати, 1 і 2
                заряди, пробіл пауза.
              </li>
            </ul>
            {ready === 'failed' ? (
              <>
                <p className="text-stone-700">
                  Цей пристрій не може показати 3D, тож Кракен пливе геть.
                </p>
                {onCannotShow && (
                  <button
                    type="button"
                    autoFocus
                    onClick={onCannotShow}
                    className={`${SEAL_BUTTON} mx-auto w-44 shrink-0`}
                  >
                    Плисти далі
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                autoFocus
                disabled={ready === 'loading'}
                onClick={() => {
                  setStarted(true)
                  setPause(false)
                }}
                className={`${SEAL_BUTTON} mx-auto w-44 shrink-0`}
              >
                {started ? 'Продовжити' : 'До бою!'}
              </button>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

/** The beast's side: its eight arms, struck off one by one, and the life left in its head. */
const BeastPanel = ({
  lost,
  headShare,
  isUp,
}: {
  lost: number
  headShare: number
  isUp: boolean
}) => (
  <div
    className={`${PARCHMENT_CARD} flex w-[min(11rem,36vw)] flex-col gap-1 px-2 py-1.5 text-right`}
  >
    <p className="text-sm font-semibold text-stone-900">Кракен</p>
    <span
      className={`h-2 overflow-hidden rounded-full bg-stone-300/80 ${isUp ? 'ring-2 ring-[#c99a3b]' : ''}`}
    >
      <span
        className="ml-auto block h-full rounded-full bg-[#8a3a1e]"
        style={{ width: `${Math.round(headShare * 100)}%` }}
      />
    </span>
    <span
      className="flex flex-wrap justify-end gap-x-0.5"
      role="img"
      aria-label={`Щупалець лишилося ${ARMS - lost} з ${ARMS}`}
    >
      {Array.from({ length: ARMS }, (_, i) => (
        <svg key={i} viewBox="0 0 12 18" className="h-4 w-2.5" aria-hidden="true">
          <path
            d="M4 17 C2 11 10 10 8 5 C7 2 3 2 3.5 5"
            fill="none"
            stroke={i < ARMS - lost ? '#8a3a1e' : '#b9ab8d'}
            strokeWidth={i < ARMS - lost ? 2.6 : 1.4}
            strokeLinecap="round"
          />
        </svg>
      ))}
    </span>
  </div>
)

type ChopButtonProps = {
  left: number
  isLashing: boolean
  chopping: boolean
  handlers: Omit<Parameters<typeof ControlButton>[0], 'label' | 'children'>
}

/** Held down the crew hacks at the arm; its rim shows how far they are through. */
const ChopButton = ({ left, isLashing, chopping, handlers }: ChopButtonProps) => (
  <button
    type="button"
    {...handlers}
    className={`pointer-events-auto relative flex h-16 min-w-52 items-center justify-center gap-2 overflow-hidden rounded-full border-2 px-6 text-xl font-bold whitespace-nowrap shadow-xl shadow-black/40 ${
      isLashing
        ? 'border-amber-100 bg-[#8a3a1e] text-amber-50'
        : 'border-amber-200 bg-[#5a3a1c] text-amber-50'
    } ${chopping ? 'scale-95' : ''}`}
  >
    <span
      className="absolute inset-y-0 left-0 bg-[#c99a3b]/45"
      style={{ width: `${Math.round((1 - left) * 100)}%` }}
      aria-hidden="true"
    />
    <svg viewBox="0 0 24 24" className="relative h-7 w-7" aria-hidden="true">
      <path d="M5 21 L15 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 6 C14 2.5 18 2 21 4 C21 8 19.5 11 16.5 12 Z" fill="currentColor" />
    </svg>
    <span className="relative">{isLashing ? 'Лягай!' : 'Рубати'}</span>
  </button>
)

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

const NEWS_TEXT: Record<KrakenNews['kind'], string | undefined> = {
  slam: 'Щупальце вдарило по палубі!',
  missed: 'Повз! Воно лежить на воді, бий!',
  seized: 'Щупальце обвило корабель: рубай!',
  swept: 'Моряків змело за борт!',
  ducked: undefined,
  severed: 'Щупальце відрубано!',
  surfaced: 'Голова виринає: заряджай ядра!',
  bitten: 'Дзьоб трощить борт! Геть звідси!',
  torn: 'Щупальце зірвалося разом зі снастями',
}

const bannerText = (hud: Hud): string | undefined => {
  if (hud.isLashing) return hud.chopping ? 'Замахується! Відпусти, хай заляжуть' : 'Команда залягла'
  const news = hud.news && NEWS_TEXT[hud.news.kind]
  if (news) return news
  if (hud.gripLeft !== undefined) return 'Тримай «Рубати», корабель не рухається'
  if (hud.clearing !== undefined)
    return `Відриваєшся від Кракена: ${Math.round(hud.clearing * 100)}%`
  if (hud.headUp) return 'Бий ядрами в голову!'
  if (hud.rearing) return 'Замах! Відверни від смуги'
  if (hud.early)
    return hud.aimed.port || hud.aimed.starboard
      ? 'Щупальце в секторі: залп!'
      : 'Постав щупальце в сектор борту'
  return undefined
}
