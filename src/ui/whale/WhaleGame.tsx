import { useEffect, useRef, useState } from 'react'
import { ALL_ARMFULS, DAYLIGHT, WALKER } from '../../data/whale.ts'
import { playBellow, playSurge } from '../../audio/kraken.ts'
import { BATTLE_SOUNDS, playSound, prepareSounds } from '../../audio/sounds.ts'
import { useSoundscape } from '../../audio/soundscape.ts'
import {
  isAboutToListen,
  isAtBoat,
  isListening,
  isSteaming,
  lumpAtHand,
  shareOf,
  startWhale,
  stepWhale,
  type WhaleNews,
  type WhaleRun,
} from '../../engine/whaleback.ts'
import { AdventureScreen, DeedButton, Gauge, PANEL } from '../adventure/AdventureScreen.tsx'
import { useAdventure } from '../adventure/useAdventure.ts'
import { useStick } from '../adventure/useStick.ts'
import { formatAmount } from '../format.ts'

type WhaleGameProps = {
  seed: number
  /** Pounds of ambergris on its back, all told. */
  pounds: number
  onFinish: (run: WhaleRun) => void
  onCannotShow: () => void
}

const NEWS_SECONDS = 2
const NEWS_TEXT: Partial<Record<WhaleNews, string>> = {
  hewn: 'Брила розкололась, бери!',
  stowed: 'Амбра в шлюпці',
  full: 'Руки повні. Неси до шлюпки',
  listens: 'Він прислухається! Завмри!',
  heard: 'Він чує кроки! Завмри!',
  doused: 'Фонтан змив тебе разом із ношею!',
  dusk: 'Сутеніє. Час до шлюпки',
  wakes: 'Він прокинувся! Біжи до шлюпки!',
}

const KEYS_STILL = [' ', 'Shift']
const KEYS_LEAVE = ['e', 'E', 'у', 'У', 'Enter']

const load = () => import('../adventure/3d/whale3d.ts').then(({ createWhale3D }) => createWhale3D)

const playSounds = (before: WhaleRun, after: WhaleRun): void => {
  for (const { kind, at } of after.news) {
    if (at <= before.time) continue
    if (kind === 'stroke' || kind === 'hewn') playSound({ sound: 'slash', volume: 0.6 })
    else if (kind === 'stowed') playSound({ sound: 'hullHit', volume: 0.25 })
    else if (kind === 'listens') playBellow(0.5)
    else if (kind === 'heard') playBellow(0.8)
    else if (kind === 'spout') playSurge(0.7, 1.6)
    else if (kind === 'doused') playSound({ sound: 'fall' })
    else if (kind === 'wakes') {
      playBellow(1)
      playSurge(1, 3)
    }
  }
}

/** The landing on the whale, played live: ambergris to the boat, and not a step while it listens. */
export const WhaleGame = ({ seed, pounds, onFinish, onCannotShow }: WhaleGameProps) => {
  const stick = useStick()
  const [isStill, setStill] = useState(false)
  const deeds = useRef({ still: false, leave: false })
  const holdStill = (value: boolean) => {
    deeds.current.still = value
    setStill(value)
  }
  const adventure = useAdventure<WhaleRun>({
    start: () => startWhale(seed),
    step: (run, dt) => {
      const { still, leave } = deeds.current
      deeds.current.leave = false
      return stepWhale(run, { push: stick.push(), still, leave }, dt)
    },
    load,
    onStep: playSounds,
    finale: ({ end, wokeAt }) => (end === 'swept' ? 3.5 : wokeAt === undefined ? 2.4 : 5.5),
    onFinish,
  })
  useSoundscape('battle', 'sea')
  useEffect(() => prepareSounds(BATTLE_SOUNDS), [])
  useEffect(() => {
    const down = ({ key, repeat }: KeyboardEvent) => {
      if (repeat) return
      if (KEYS_STILL.includes(key)) holdStill(true)
      if (KEYS_LEAVE.includes(key)) deeds.current.leave = true
    }
    const up = ({ key }: KeyboardEvent) => {
      if (KEYS_STILL.includes(key)) holdStill(false)
    }
    const letGo = () => holdStill(false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', letGo)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', letGo)
    }
  }, [])

  const { run } = adventure
  const isAwake = run.wokeAt !== undefined
  const isAlert = isAboutToListen(run) || isListening(run)
  return (
    <AdventureScreen
      label="На спині кита"
      background="#7d9a9a"
      adventure={adventure}
      stick={stick}
      title="Дивний берег"
      opening="Пісок тонкий, під ним щось гладке й тепле. Скрізь лежать світлі пахучі брили."
      rules={[
        <>
          <b>Амбра</b>: веди капітана пальцем по екрану й зупиняйся біля брил. Малі беруть руками,
          великі треба рубати, а це гучно.
        </>,
        <>
          <b>Шлюпка</b>: за раз донесеш {WALKER.carries} оберемки. Твоє лише те, що вже в шлюпці.
          Матроси теж носять малі брили.
        </>,
        <>
          <b>Острів дихає.</b> Кроки й сокира його тривожать. Коли він прислухається, тримай
          «Завмри», і всі закам’яніють.
        </>,
        <>
          <b>Фонтан</b>: де пішла пара, там зараз ударить вода. Відійди.
        </>,
        <>Прокинеться, і острів піде під воду. Біжи до шлюпки!</>,
      ]}
      keys="Клавіші: стрілки або W A S D іти, пробіл завмерти, E відчалити, Esc пауза."
      startLabel="На берег"
      unseen="Цей пристрій не може показати 3D, тож амбру зберуть самі матроси."
      onCannotShow={onCannotShow}
      left={
        <div className={PANEL}>
          <Gauge
            name={run.stir < 60 && !isAwake ? 'Острів спить' : 'Острів прокидається'}
            share={run.stir / 100}
            isLow={run.stir >= 60}
          />
          <Gauge
            name="До темряви"
            share={1 - run.time / DAYLIGHT}
            isLow={DAYLIGHT - run.time < 20}
            note={`${Math.max(0, Math.ceil(DAYLIGHT - run.time))} с`}
          />
        </div>
      }
      right={
        <div className={PANEL}>
          <Gauge name="У шлюпці" share={run.stowed / ALL_ARMFULS} />
          <p className="flex flex-wrap justify-between gap-x-2 font-sans text-xs text-stone-700 tabular-nums">
            <span>Амбра</span>
            <span className="font-semibold text-stone-900">
              {formatAmount(Math.round(pounds * shareOf(run)))} фунтів
            </span>
          </p>
          <p className="flex justify-between gap-2 font-sans text-xs text-stone-700">
            <span>У руках</span>
            <span className="tabular-nums">
              {run.captain.carrying} з {WALKER.carries}
            </span>
          </p>
        </div>
      }
      news={newsText(run)}
    >
      {isAtBoat(run) && run.time > 3 && !run.end && (
        <DeedButton
          label="Відчалити"
          icon={<OarIcon />}
          onDown={() => {
            deeds.current.leave = true
          }}
        />
      )}
      <DeedButton
        label="Завмри"
        icon={<StillIcon />}
        isDisabled={isAwake}
        isCalled={isAlert && !isAwake}
        isHeld={isStill}
        onDown={() => holdStill(true)}
        onUp={() => holdStill(false)}
      />
    </AdventureScreen>
  )
}

const newsText = (run: WhaleRun): string | undefined => {
  if (run.end === 'swept') return 'Острів пішов під воду!'
  if (run.end) return run.wokeAt === undefined ? 'Відчалили тихо' : 'Встигли!'
  if (run.wokeAt !== undefined) return NEWS_TEXT.wakes
  if (isListening(run) || isAboutToListen(run))
    return run.captain.isStill ? 'Тихо… не ворушись' : NEWS_TEXT.listens
  if (isSteaming(run)) return 'З-під піску йде пара!'
  const news = run.news.findLast(
    ({ kind, at }) => run.time - at < NEWS_SECONDS && NEWS_TEXT[kind] !== undefined,
  )
  if (news) return NEWS_TEXT[news.kind]
  const hand = lumpAtHand(run)
  if (hand && hand.strokes > 0 && run.captain.carrying === 0) return 'Рубаєш брилу'
  if (run.stir > 75) return 'Острів здригається. Постій тихо'
  if (run.lumps.length === 0) return 'Усе зібрано. Відчалюй!'
  if (run.time < 5) return 'Зупиняйся біля брил із ромбами'
  return undefined
}

const StillIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <path
      d="M7 12 V6 a1.5 1.5 0 0 1 3 0 V11 M10 10 V4.5 a1.5 1.5 0 0 1 3 0 V11 M13 10.5 V5.5 a1.5 1.5 0 0 1 3 0 V13 M7 12 V10 a1.5 1.5 0 0 0 -3 0 V14 a7 7 0 0 0 7 7 h1 a5 5 0 0 0 5 -5 l1.5 -4.5 a1.4 1.4 0 0 0 -2.6 -1"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const OarIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <path d="M3 13 H21 Q19 19 14 19 H9 Q5 19 3 13 Z" fill="currentColor" />
    <path d="M7 4 L15 17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M5.5 1.5 L9 3 L8 7 L5 6 Z" fill="currentColor" />
  </svg>
)
