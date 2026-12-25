import { useEffect, useRef, useState } from 'react'
import { playSurge } from '../../audio/kraken.ts'
import { BATTLE_SOUNDS, playSound, prepareSounds } from '../../audio/sounds.ts'
import { useSoundscape } from '../../audio/soundscape.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import type { WaveKind } from '../../data/stormGame.ts'
import {
  isHoldingFast,
  isReadyFor,
  startStorm,
  stepStorm,
  takenBy,
  tollOf,
  wavesAhead,
  type Stake,
  type StormRun,
  type StormToll,
} from '../../engine/stormGame.ts'
import { AdventureScreen, DeedButton, Gauge, PANEL } from '../adventure/AdventureScreen.tsx'
import { useAdventure } from '../adventure/useAdventure.ts'
import { useStick } from '../adventure/useStick.ts'

type StormGameProps = {
  seed: number
  shipType: ShipTypeId
  stake: Stake
  /** The good the sea can get at, by name. */
  goodName?: string | undefined
  onFinish: (run: StormRun) => void
  onCannotShow: () => void
}

const NEWS_SECONDS = 1.2
const KEYS_HOLD = [' ', 'Shift']

const playSounds = (before: StormRun, after: StormRun): void => {
  for (const { struck, kind } of after.met.slice(before.met.length)) {
    playSurge(struck ? 1 : 0.5, struck ? 1.8 : 1.2)
    if (!struck) continue
    playSound({ sound: 'hullHit' })
    if (kind === 'beam') playSound({ sound: 'fall', delay: 0.2 })
    if (kind === 'giant') playSound({ sound: 'splash', delay: 0.4 })
  }
}

/** The storm played live: steer through the breakers, bow to the beam seas, hold fast under the giants. */
export const StormGame = ({
  seed,
  shipType,
  stake,
  goodName = 'Товар',
  onFinish,
  onCannotShow,
}: StormGameProps) => {
  const stick = useStick()
  const [isHeld, setHeld] = useState(false)
  const held = useRef(false)
  const hold = (value: boolean) => {
    held.current = value
    setHeld(value)
  }
  const adventure = useAdventure<StormRun>({
    start: () => startStorm(seed),
    step: (run, dt) => stepStorm(run, { steer: stick.push().x, hold: held.current }, dt),
    load: () =>
      import('../adventure/3d/storm3d.ts').then(({ stormStageOf }) => stormStageOf(shipType)),
    onStep: playSounds,
    finale: () => 2.2,
    onFinish,
  })
  useSoundscape('battle', 'battle')
  useEffect(() => prepareSounds([...BATTLE_SOUNDS, 'storm']), [])
  const { run, isStarted } = adventure
  useEffect(() => {
    if (isStarted) playSound({ sound: 'storm' })
  }, [isStarted])
  useEffect(() => {
    const down = ({ key, repeat }: KeyboardEvent) => {
      if (!repeat && KEYS_HOLD.includes(key)) hold(true)
    }
    const up = ({ key }: KeyboardEvent) => {
      if (KEYS_HOLD.includes(key)) hold(false)
    }
    const letGo = () => hold(false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', letGo)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', letGo)
    }
  }, [])

  const toll = tollOf(run, stake)
  const [next] = wavesAhead(run)
  const left = stake.hullNow - toll.hull
  const loss = (kind: WaveKind) => LOSS_TEXT[takenBy(kind, stake)]
  return (
    <AdventureScreen
      label="Шторм"
      background="#3d4d52"
      adventure={adventure}
      stick={stick}
      title="Шторм!"
      opening="Небо почорніло, вітер рве снасті. Стань до керма й проведи корабель крізь хвилі."
      rules={[
        <>
          <b>Гребінь із проломом</b>: веди корабель пальцем ліворуч чи праворуч, у світлу смугу.
          Інакше {loss('breaker')}.
        </>,
        <>
          <b>Бічна хвиля</b>: поверни до неї носом, куди вказують стрілки на воді. Інакше{' '}
          {loss('beam')}.
        </>,
        <>
          <b>Велетенський вал</b>: стань прямо й тримай «Тримайсь!», доки не перевалить. Інакше{' '}
          {loss('giant')}.
        </>,
        <>Поки тримаєш «Тримайсь!», корабель майже не слухає керма.</>,
      ]}
      keys="Клавіші: стрілки або A і D кермо, пробіл триматися, Esc пауза."
      startLabel="До керма"
      unseen="Цей пристрій не може показати 3D, тож зі штормом упорається команда."
      onCannotShow={onCannotShow}
      left={
        <div className={PANEL}>
          <Gauge
            name="Корпус"
            share={left / stake.hull}
            isLow={left < stake.hull * 0.35}
            note={`${left}`}
          />
          <Gauge
            name="Шторм"
            share={1 - run.met.length / run.waves.length}
            note={run.end ? 'стихає' : `ще ${run.waves.length - run.met.length}`}
          />
        </div>
      }
      right={
        <div className={PANEL}>
          <Loss name="Моряки" left={stake.sailors - toll.sailors} lost={toll.sailors} />
          <Loss name={goodName} left={stake.goods - toll.goods} lost={toll.goods} />
        </div>
      }
      news={newsText(run, stake)}
    >
      <DeedButton
        label="Тримайсь!"
        icon={<RopeIcon />}
        isCalled={next?.kind === 'giant'}
        isHeld={isHeld}
        onDown={() => hold(true)}
        onUp={() => hold(false)}
      />
    </AdventureScreen>
  )
}

const Loss = ({ name, left, lost }: { name: string; left: number; lost: number }) => (
  <p className="flex justify-between gap-2 font-sans text-xs text-stone-700 tabular-nums">
    <span className="min-w-0 truncate">{name}</span>
    <span className="shrink-0 font-semibold text-stone-900">
      {left}
      {lost > 0 && <span className="text-[#8a3a1e]"> (−{lost})</span>}
    </span>
  </p>
)

const LOSS_TEXT = {
  hull: 'постраждає корпус',
  sailors: 'змиє моряка',
  goods: 'море забере товар',
} as const satisfies Record<keyof StormToll, string>

const STRUCK_TEXT = {
  hull: 'Хвиля вдарила в корпус!',
  sailors: 'Людина за бортом!',
  goods: 'Вал змив товар із трюму!',
} as const satisfies Record<keyof StormToll, string>

const newsText = (run: StormRun, stake: Stake): string | undefined => {
  if (run.end)
    return run.met.some(({ struck }) => struck) ? 'Шторм стихає' : 'Шторм позаду, жодного удару!'
  const [next] = wavesAhead(run)
  const last = run.met.at(-1)
  const isJustStruck = last?.struck === true && run.time - last.at < NEWS_SECONDS
  if (last && isJustStruck) return STRUCK_TEXT[takenBy(last.kind, stake)]
  if (!next) return undefined
  if (next.kind === 'breaker')
    return isReadyFor(run, next)
      ? 'Так тримати, у пролом!'
      : `Гребінь! Пролом ${next.gap < run.ship.y ? 'ліворуч' : 'праворуч'}`
  if (next.kind === 'beam')
    return isReadyFor(run, next)
      ? 'Ніс до хвилі, так тримати!'
      : `Бічна хвиля! Повертай ${next.side < 0 ? 'ліворуч' : 'праворуч'}`
  if (isReadyFor(run, next)) return 'Тримаймося!'
  return isHoldingFast(run) ? 'Відпусти й вирівняй корабель!' : 'Велетенський вал! Прямо й тримайсь!'
}

const RopeIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <circle cx="12" cy="13.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
    <path
      d="M12 7 V2 M8.5 4.5 H15.5 M7.6 9.2 L10 11.4 M16.4 9.2 L14 11.4 M7.6 17.8 L10 15.6 M16.4 17.8 L14 15.6"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
)
