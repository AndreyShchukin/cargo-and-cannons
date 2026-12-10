import { useEffect, useState } from 'react'
import { GOODS } from '../../data/goods.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import type { SeaEvent } from '../../engine/events.ts'
import { formatAmount, formatDays, formatDucats } from '../format.ts'
import { PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { SeaEventScene } from './SeaEventScene.tsx'
import { SCENE_MS } from './seaScene.ts'

type SeaEventCardProps = { event: SeaEvent; shipType: ShipTypeId; onClose: () => void }

const prefersStill = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/**
 * What happened at sea, on a parchment card in the middle of the map: first
 * the scene plays out with the player's own ship, then the outcome and «Далі»
 * appear. A tap on the scene skips to the end. Time waits for «Далі».
 */
export const SeaEventCard = ({ event, shipType, onClose }: SeaEventCardProps) => {
  const { title, story, outcome } = describe(event)
  const [still] = useState(prefersStill)
  const [done, setDone] = useState(still)
  const [skipped, setSkipped] = useState(false)
  useEffect(() => {
    if (done) return
    const timer = window.setTimeout(() => setDone(true), SCENE_MS[event.kind])
    return () => window.clearTimeout(timer)
  }, [done, event.kind])
  const skip = () => {
    if (done) return
    setDone(true)
    setSkipped(true)
  }
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-stone-900/30 p-3 sm:p-4">
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="sea-event-title"
        className={`${PARCHMENT_CARD} sea-event-in flex max-h-full w-full max-w-md flex-col sm:max-w-lg items-center gap-3 overflow-y-auto px-4 py-4 text-center font-serif sm:px-5 sm:py-5`}
      >
        <h2 id="sea-event-title" className="text-2xl font-bold text-stone-900">
          {title}
        </h2>
        <div className="w-full cursor-pointer" onClick={skip}>
          <SeaEventScene event={event} shipType={shipType} still={still || skipped} />
        </div>
        <p className="text-stone-700 italic">{story}</p>
        {done ? (
          <>
            <ul className="sea-outcome-in flex flex-col gap-1 font-sans text-sm font-semibold text-stone-800">
              {outcome.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={onClose}
              autoFocus
              className={`${SEAL_BUTTON} sea-outcome-in mt-1 w-40`}
            >
              Далі
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={skip}
            autoFocus
            className="font-sans text-sm text-stone-600 underline decoration-dotted underline-offset-4"
          >
            Пропустити
          </button>
        )}
      </article>
    </div>
  )
}

type Description = { title: string; story: string; outcome: string[] }

const describe = (event: SeaEvent): Description => {
  switch (event.kind) {
    case 'storm':
      return {
        title: 'Шторм',
        story: 'Небо почорніло, хвилі заливають палубу. Команда до ранку б’ється за корабель.',
        outcome: [
          `Корпус −${formatAmount(event.hullLost)}`,
          ...(event.washedOverboard
            ? [
                `Хвиля змила: ${GOODS[event.washedOverboard.goodId].name}, ${formatAmount(event.washedOverboard.quantity)} од.`,
              ]
            : []),
          ...(event.sailorsLost
            ? [`Хвилями змило за борт: ${formatAmount(event.sailorsLost)} матр.`]
            : []),
          'Завтра корабель пройде вдвічі менше',
        ],
      }
    case 'wreck':
      return 'gold' in event
        ? {
            title: 'Уламки',
            story:
              'Серед уламків чийогось корабля гойдається скриня. Матроси витягають її на борт.',
            outcome: [`У скрині ${formatDucats(event.gold)}`],
          }
        : {
            title: 'Уламки',
            story: 'На хвилях гойдаються бочки з розбитого корабля. Матроси виловлюють, що можуть.',
            outcome: [
              `У трюм: ${GOODS[event.found.goodId].name}, ${formatAmount(event.found.quantity)} од.`,
            ],
          }
    case 'sickness':
      return {
        title: 'Хвороба',
        story: 'Довгий рейс дається взнаки: частина матросів злягла з гарячкою.',
        outcome: sicknessOutcome(event),
      }
    case 'fair-wind':
      return {
        title: 'Попутний вітер',
        story: 'Вітер дме в корму, вітрила напнуті. Матроси співають за роботою.',
        outcome: ['Завтра корабель пройде у півтора раза більше'],
      }
  }
}

/** Who fell ill, what the medicine did, who died and how long the rest lie abed. */
const sicknessOutcome = (event: Extract<SeaEvent, { kind: 'sickness' }>): string[] => {
  const died = event.died ?? 0
  const up = event.sick - died
  return [
    `Злягли: ${formatAmount(event.sick)} матр.`,
    event.chestsUsed
      ? `Відкрито скринь ліків: ${formatAmount(event.chestsUsed)}, лікують ${formatAmount(event.treated ?? 0)} матр.`
      : 'Ліків на борту немає',
    ...(died > 0 ? [`Померли: ${formatAmount(died)} матр.`] : []),
    ...(up > 0 && event.days
      ? [`Решта стане до роботи за ${formatDays(event.days)} або одразу в порту`]
      : []),
  ]
}
