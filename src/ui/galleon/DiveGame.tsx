import { useEffect, useRef, useState } from 'react'
import { BELL_AIR, CHAIN_CRACKS, DIVER, DIVES, LOADS, type LoadKind } from '../../data/galleon.ts'
import { playBellow, playSurge } from '../../audio/kraken.ts'
import { BATTLE_SOUNDS, playSound, prepareSounds } from '../../audio/sounds.ts'
import { useSoundscape } from '../../audio/soundscape.ts'
import {
  isInBell,
  isSurgeNear,
  isSurging,
  kindOf,
  loadAtHand,
  startDive,
  stepDive,
  type DiveNews,
  type DiveRun,
  type DiveSetup,
  type LoadId,
} from '../../engine/diving.ts'
import { AdventureScreen, DeedButton, Gauge, PANEL } from '../adventure/AdventureScreen.tsx'
import { useAdventure } from '../adventure/useAdventure.ts'
import { useStick } from '../adventure/useStick.ts'
import { formatDucats } from '../format.ts'

type DiveGameProps = {
  setup: DiveSetup
  /** What these loads are worth, in ducats. */
  worthOf: (loads: readonly LoadId[]) => number
  onFinish: (run: DiveRun) => void
  onCannotShow: () => void
}

const NEWS_SECONDS = 2.4
const NEWS_TEXT: Record<DiveNews, string> = {
  grabbed: 'Є! Тягни до дзвона',
  stowed: 'У дзвоні!',
  surge: 'Хвиля рве ланцюг!',
  shark: 'Акула! Убік!',
  bitten: 'Акула вдарила, вантаж випав!',
  fainted: 'Повітря скінчилось, тягнуть за линву',
  cracking: 'Ланцюг тріщить! Піднімай дзвін',
  airless: 'У дзвоні мало повітря',
}

const KEYS_SPURT = [' ', 'Shift']
const KEYS_RAISE = ['e', 'E', 'у', 'У', 'Enter']

const load = () => import('../adventure/3d/dive3d.ts').then(({ createDive3D }) => createDive3D)

const playSounds = (before: DiveRun, after: DiveRun): void => {
  for (const { kind, at } of after.news) {
    if (at <= before.time) continue
    if (kind === 'surge') playSurge(0.8, 2)
    else if (kind === 'stowed') playSound({ sound: 'hullHit', volume: 0.35 })
    else if (kind === 'grabbed') playSurge(0.25, 0.5)
    else if (kind === 'shark') playBellow(0.35)
    else if (kind === 'bitten') playSound({ sound: 'fall' })
    else if (kind === 'fainted') playSurge(0.5, 1)
    else if (kind === 'cracking') playSound({ sound: 'hullHit', volume: 0.7 })
  }
  if (after.end === 'parted' && !before.end) {
    playSound({ sound: 'hullHit' })
    playSurge(1, 2.4)
  }
}

/** One dive, played live: from the bell to the galleon and back on one breath. */
export const DiveGame = ({ setup, worthOf, onFinish, onCannotShow }: DiveGameProps) => {
  const stick = useStick()
  const deeds = useRef({ spurt: false, raise: false })
  const adventure = useAdventure<DiveRun>({
    start: () => startDive(setup),
    step: (run, dt) => {
      const { spurt, raise } = deeds.current
      deeds.current = { spurt: false, raise: false }
      return stepDive(run, { push: stick.push(), spurt, raise }, dt)
    },
    load,
    onStep: playSounds,
    finale: ({ end }) => (end === 'parted' ? 2.8 : 1.8),
    onFinish,
  })
  useSoundscape('battle', 'sea')
  useEffect(() => prepareSounds(BATTLE_SOUNDS), [])
  useEffect(() => {
    const down = ({ key, repeat }: KeyboardEvent) => {
      if (repeat) return
      if (KEYS_SPURT.includes(key)) deeds.current.spurt = true
      if (KEYS_RAISE.includes(key)) deeds.current.raise = true
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [])

  const { run } = adventure
  const inBell = isInBell(run)
  const [silver] = useState(() => worthOf(setup.raised))
  const inHand = run.stowed.length > 0 ? worthOf(run.stowed) : 0
  return (
    <AdventureScreen
      label="Занурення до галеона"
      background="#4d7473"
      adventure={adventure}
      stick={stick}
      title={`Занурення ${setup.dive + 1} з ${DIVES}`}
      opening="Дзвін ліг на дно поруч із галеоном. Вдихни глибше й пливи."
      rules={[
        <>
          <b>Пливи</b>: веди пальцем по екрану. Зупинись над скринею, гарматами чи скарбничкою в
          каюті, і нирець візьме їх. Неси до дзвона.
        </>,
        <>
          <b>Дихання</b> вистачає на {DIVER.breath} секунд. У дзвоні воно вертається, але повітря
          там теж не вічне.
        </>,
        <>
          <b>Ланцюг</b> стирається з часом, від вантажу в дзвоні й від хвиль. Обірветься, і все, що
          в дзвоні, пропаде. Тому піднімай вчасно.
        </>,
        <>
          <b>Акула</b> спершу націлиться, тоді кинеться прямо. Відпливи зі смуги ривком.
        </>,
      ]}
      keys="Клавіші: стрілки або W A S D пливти, пробіл ривок, E підняти дзвін, Esc пауза."
      startLabel="Пірнати"
      unseen="Цей пристрій не може показати 3D, тож нирці впораються самі."
      onCannotShow={onCannotShow}
      left={
        <div className={PANEL}>
          <Gauge
            name="Дихання"
            share={run.diver.breath / DIVER.breath}
            isLow={run.diver.breath < DIVER.breath * 0.33}
            note={`${Math.ceil(run.diver.breath)} с`}
          />
          <Gauge name="Повітря в дзвоні" share={run.bellAir / BELL_AIR} isLow={run.bellAir < 15} />
        </div>
      }
      right={
        <div className={PANEL}>
          <Gauge
            name="Ланцюг"
            share={run.chain}
            isLow={run.chain < CHAIN_CRACKS}
            note={`${Math.round(run.chain * 100)}%`}
          />
          <p className="flex flex-wrap justify-between gap-x-2 font-sans text-xs text-stone-700 tabular-nums">
            <span>У дзвоні</span>
            <span className="font-semibold text-stone-900">{formatDucats(inHand)}</span>
          </p>
          {silver > 0 && (
            <p className="hidden justify-between gap-x-2 font-sans text-xs text-stone-700 tabular-nums sm:flex short:hidden">
              <span>На палубі</span>
              <span>{formatDucats(silver)}</span>
            </p>
          )}
        </div>
      }
      news={newsText(run)}
    >
      {inBell && run.time > 1 && !run.end && (
        <DeedButton
          label="Підняти"
          icon={<RaiseIcon />}
          isCalled={run.chain < CHAIN_CRACKS && run.stowed.length > 0}
          onDown={() => {
            deeds.current.raise = true
          }}
        />
      )}
      <DeedButton
        label="Ривок"
        icon={<SpurtIcon />}
        isDisabled={inBell}
        isCalled={run.sharks.some(({ mood }) => mood === 'charging')}
        onDown={() => {
          deeds.current.spurt = true
        }}
      />
    </AdventureScreen>
  )
}

const HAND_TEXT: Record<LoadKind, string> = {
  chest: 'Береш скриню срібла',
  guns: 'Чіпляєш гармати, тримайся',
  cabin: 'Дістаєш скарбничку капітана',
}

const newsText = (run: DiveRun): string | undefined => {
  if (run.end === 'parted')
    return run.drowned ? 'Ланцюг обірвався! Нирець далеко від дзвона…' : 'Ланцюг обірвався! Нагору!'
  if (run.end) return 'Дзвін іде нагору'
  const news = run.news.findLast(({ at }) => run.time - at < NEWS_SECONDS)
  if (news) return NEWS_TEXT[news.kind]
  if (isSurgeNear(run)) return 'Іде велика хвиля'
  if (isSurging(run)) return NEWS_TEXT.surge
  const hand = loadAtHand(run)
  if (hand && run.diver.grabbing > 0) return HAND_TEXT[hand.kind]
  if (run.diver.breath < 5) return 'Дихання кінчається, до дзвона!'
  if (run.diver.carrying && LOADS[kindOf(run.diver.carrying)].weight > 1) return 'Важко. До дзвона!'
  if (run.loads.length === 0) return 'Галеон порожній. Піднімай дзвін'
  if (run.time < 5) return 'Галеон попереду. Пливи до ромбів'
  return undefined
}

const SpurtIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <path
      d="M4 6 L10 12 L4 18 M11 6 L17 12 L11 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const RaiseIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <path d="M9.5 10 Q5.5 12 5 20 H19 Q18.5 12 14.5 10 Z" fill="currentColor" />
    <path
      d="M12 9 V2 M8.5 5.5 L12 2 L15.5 5.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
