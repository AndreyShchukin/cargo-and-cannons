import { useEffect, useRef, useState } from 'react'
import { LETTERS, LETTERS_TO_CAPTAIN, NIGHT } from '../../data/dutchman.ts'
import { playBellow, playSurge } from '../../audio/kraken.ts'
import { playGhostBell } from '../../audio/ghostBell.ts'
import { BATTLE_SOUNDS, playSound, prepareSounds } from '../../audio/sounds.ts'
import { useSoundscape } from '../../audio/soundscape.ts'
import {
  isAtHelmsman,
  isAtPlank,
  isCaptainCalling,
  isGusting,
  isTolling,
  lampAt,
  startDeck,
  stepDeck,
  type DeckNews,
  type DeckRun,
} from '../../engine/ghostDeck.ts'
import { AdventureScreen, DeedButton, Gauge, PANEL } from '../adventure/AdventureScreen.tsx'
import { useAdventure } from '../adventure/useAdventure.ts'
import { useStick } from '../adventure/useStick.ts'

type BoardingGameProps = {
  seed: number
  onFinish: (run: DeckRun) => void
  onCannotShow: () => void
}

const NEWS_SECONDS = 2
const NEWS_TEXT: Partial<Record<DeckNews, string>> = {
  letter: 'Лист у торбі',
  called: 'Старий капітан кличе до керма!',
  captain: 'Він віддав останній лист і свій ліхтар',
  touched: 'Крижаний дотик! Лист вилетів із рук',
  scattered: 'Тінь розтанула',
  dry: 'Олива вигоріла. Зачекай',
  more: 'З трюму піднялася ще одна тінь',
  dawnNear: 'Небо світлішає. Час до трапа',
}

const KEYS_LIGHT = [' ', 'Shift']
const KEYS_LEAVE = ['e', 'E', 'у', 'У', 'Enter']

const load = () => import('../adventure/3d/deck3d.ts').then(({ createDeck3D }) => createDeck3D)

const playSounds = (before: DeckRun, after: DeckRun): void => {
  for (const { kind, at } of after.news) {
    if (at <= before.time) continue
    if (kind === 'bell') playGhostBell()
    else if (kind === 'gust') playSurge(0.45, 2.6)
    else if (kind === 'touched') playSound({ sound: 'fall' })
    else if (kind === 'scattered') playSurge(0.25, 0.7)
    else if (kind === 'called' || kind === 'captain') playGhostBell(0.6)
    else if (kind === 'more') playBellow(0.35)
    else if (kind === 'dawn') playSurge(0.8, 3)
  }
}

/** The hour aboard the Dutchman, played live: letters from the dead, and a lantern against the shades. */
export const BoardingGame = ({ seed, onFinish, onCannotShow }: BoardingGameProps) => {
  const stick = useStick()
  const [isLit, setLit] = useState(false)
  const deeds = useRef({ light: false, leave: false })
  const holdLight = (value: boolean) => {
    deeds.current.light = value
    setLit(value)
  }
  const adventure = useAdventure<DeckRun>({
    start: () => startDeck(seed),
    step: (run, dt) => {
      const { light, leave } = deeds.current
      deeds.current.leave = false
      return stepDeck(run, { push: stick.push(), light, leave }, dt)
    },
    load,
    onStep: playSounds,
    finale: () => 4.5,
    onFinish,
  })
  useSoundscape('battle', 'sea')
  useEffect(() => prepareSounds(BATTLE_SOUNDS), [])
  useEffect(() => {
    const down = ({ key, repeat }: KeyboardEvent) => {
      if (repeat) return
      if (KEYS_LIGHT.includes(key)) holdLight(true)
      if (KEYS_LEAVE.includes(key)) deeds.current.leave = true
    }
    const up = ({ key }: KeyboardEvent) => {
      if (KEYS_LIGHT.includes(key)) holdLight(false)
    }
    const letGo = () => holdLight(false)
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
  const { captain } = run
  const isThreatened = run.shades.some(
    ({ mood, x, y }) => mood === 'hunting' && Math.hypot(x - captain.x, y - captain.y) < 11,
  )
  const cannotLight = run.isDry || (isGusting(run) && !lampAt(captain))
  return (
    <AdventureScreen
      label="На палубі «Летючого голландця»"
      background="#24363a"
      adventure={adventure}
      stick={stick}
      title="Корабель без вогнів"
      opening="Дошки м’які від віків. З туману дивляться бліді моряки, і в кожного в руці лист додому."
      rules={[
        <>
          <b>Листи</b>: веди капітана пальцем по екрану й зупиняйся біля блідих моряків. У темряві
          їх ледь видно, тож підходь ближче або присвіти.
        </>,
        <>
          <b>Тіні</b> женуться за живим теплом. Повернись до тіні й тримай «Світити»: від світла
          вона стане й розтане. Олива швидко вигорає.
        </>,
        <>
          <b>Дзвін</b>: за мить вітер задує ліхтар. Стань у коло палубної лампи, туди тіні не
          заходять, і там зігрієшся.
        </>,
        <>
          <b>Старий капітан</b> біля керма віддасть свій лист і ліхтар, коли збереш{' '}
          {LETTERS_TO_CAPTAIN} листів.
        </>,
        <>Повернись до трапа до світанку, бо корабель розтане разом із тобою.</>,
      ]}
      keys="Клавіші: стрілки або W A S D іти, пробіл світити, E на трап, Esc пауза."
      startLabel="На палубу"
      unseen="Цей пристрій не може показати 3D, тож мертві передадуть кілька листів через борт."
      onCannotShow={onCannotShow}
      left={
        <div className={PANEL}>
          <Gauge name="Тепло" share={run.warmth / 100} isLow={run.warmth < 35} />
          <Gauge
            name={run.isDry ? 'Олива збирається' : 'Олива'}
            share={run.oil}
            isLow={run.isDry || run.oil < 0.25}
          />
        </div>
      }
      right={
        <div className={PANEL}>
          <Gauge
            name="До світанку"
            share={1 - run.time / NIGHT}
            isLow={NIGHT - run.time < 20}
            note={`${Math.max(0, Math.ceil(NIGHT - run.time))} с`}
          />
          <p className="flex justify-between gap-2 font-sans text-xs text-stone-700">
            <span>Листи</span>
            <span className="font-semibold text-stone-900 tabular-nums">
              {run.letters} з {LETTERS}
            </span>
          </p>
          <p className="flex justify-between gap-2 font-sans text-xs text-stone-700">
            <span>Лист капітана</span>
            <span className="tabular-nums">
              {run.hasCaptainsLetter
                ? 'є'
                : isCaptainCalling(run)
                  ? 'чекає'
                  : `ще ${LETTERS_TO_CAPTAIN - run.given}`}
            </span>
          </p>
        </div>
      }
      news={newsText(run)}
    >
      {isAtPlank(run) && run.time > 3 && !run.end && (
        <DeedButton
          label="На трап"
          icon={<PlankIcon />}
          onDown={() => {
            deeds.current.leave = true
          }}
        />
      )}
      <DeedButton
        label="Світити"
        icon={<LanternIcon />}
        isDisabled={cannotLight}
        isCalled={isThreatened && !cannotLight}
        isHeld={isLit}
        onDown={() => holdLight(true)}
        onUp={() => holdLight(false)}
      />
    </AdventureScreen>
  )
}

const newsText = (run: DeckRun): string | undefined => {
  if (run.end === 'left') return 'Ти на своєму кораблі'
  if (run.end === 'chilled') return 'Холод збив тебе з ніг. Свої витягли тебе через борт'
  if (run.end === 'faded') return 'Палуба розтанула під ногами!'
  if (run.dawnAt !== undefined) return 'Світанок! Біжи до трапа!'
  if (isTolling(run)) return lampAt(run.captain) ? 'Дзвін! Стій у світлі' : 'Дзвін! До лампи!'
  const news = run.news.findLast(
    ({ kind, at }) => run.time - at < NEWS_SECONDS && NEWS_TEXT[kind] !== undefined,
  )
  if (news) return NEWS_TEXT[news.kind]
  if (isGusting(run)) return 'Вітер задув ліхтар'
  if (run.warmth < 30) return 'Ти замерзаєш. Погрійся біля лампи'
  if (isAtHelmsman(run)) return 'Старий капітан простягає лист'
  if (run.senders.length === 0 && run.hasCaptainsLetter) return 'Усі листи в торбі. До трапа!'
  if (run.time < 5) return 'Шукай блідих моряків із листами'
  return undefined
}

const LanternIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <path
      d="M8 7 Q12 0 16 7"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path d="M7 8 H17 L16 10 V18 L17.5 21 H6.5 L8 18 V10 Z" fill="currentColor" />
    <path d="M12 10.5 Q15 14 12 17.5 Q9 14 12 10.5 Z" fill="#e7b45c" />
  </svg>
)

const PlankIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <path d="M2 18 L20 9 L22 12 L4 21 Z" fill="currentColor" />
    <path
      d="M4 10 L14 5 M14 5 L10 3.5 M14 5 L12 8.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
