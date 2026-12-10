import type { ReactNode } from 'react'
import { GOODS } from '../../data/goods.ts'
import type { SeaEvent, SeaEventKind } from '../../engine/events.ts'
import { formatAmount, formatDays, formatDucats } from '../format.ts'
import { PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'

type SeaEventCardProps = { event: SeaEvent; onClose: () => void }

/** What happened at sea, on a parchment card in the middle of the map; time waits for «Далі». */
export const SeaEventCard = ({ event, onClose }: SeaEventCardProps) => {
  const { title, story, outcome } = describe(event)
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-stone-900/30 p-4">
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="sea-event-title"
        className={`${PARCHMENT_CARD} sea-event-in flex w-full max-w-sm flex-col items-center gap-3 px-5 py-5 text-center font-serif`}
      >
        <EventPicture kind={event.kind} />
        <h2 id="sea-event-title" className="text-2xl font-bold text-stone-900">
          {title}
        </h2>
        <p className="text-stone-700 italic">{story}</p>
        <ul className="flex flex-col gap-1 font-sans text-sm font-semibold text-stone-800">
          {outcome.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <button type="button" onClick={onClose} autoFocus className={`${SEAL_BUTTON} mt-1 w-40`}>
          Далі
        </button>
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

const INK = '#2f1e0f'

/** A small ink vignette for each kind of event. */
const EventPicture = ({ kind }: { kind: SeaEventKind }) => (
  <svg viewBox="0 0 64 48" className="h-20 w-28" aria-hidden="true">
    <g stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {PICTURES[kind]}
    </g>
  </svg>
)

const WAVES = (
  <path
    d="M4 40 q5 -4 10 0 t10 0 t10 0 t10 0 t10 0 t10 0"
    fill="none"
    stroke="#3f5a66"
    strokeWidth="1.8"
  />
)

const PICTURES = {
  storm: (
    <>
      <path
        d="M14 22 a8 8 0 0 1 4 -14 a11 11 0 0 1 21 -1 a8 8 0 0 1 11 9 a6 6 0 0 1 -2 6 Z"
        fill="#6b7a80"
      />
      <path d="M33 22 L28 31 H33 L29 39" fill="none" stroke="#c99a3b" strokeWidth="2" />
      <path d="M16 26 l-2 6 M22 26 l-2 6 M42 26 l-2 6 M48 26 l-2 6" fill="none" opacity="0.6" />
      {WAVES}
    </>
  ),
  wreck: (
    <>
      <path d="M8 34 L30 30 L31 33 L9 37 Z" fill="#8a5a2e" />
      <path d="M42 18 Q38 27 42 36 H54 Q58 27 54 18 Z" fill="#8a5a2e" />
      <path d="M40.6 22 H55.4 M40.6 32 H55.4" fill="none" stroke="#3d2410" strokeWidth="2" />
      <path d="M20 31 L23 24" fill="none" />
      {WAVES}
    </>
  ),
  sickness: (
    <>
      <path d="M8 14 Q32 34 56 14" fill="none" stroke="#7a4a22" strokeWidth="1.2" />
      <path d="M10 15 Q32 30 54 15 Q32 38 10 15 Z" fill="#d6bd86" />
      <circle cx="20" cy="19" r="4" fill="#efe1bd" />
      <path d="M17 12 q3 -3 6 0" fill="none" stroke="#8a3a1e" strokeWidth="1.2" />
      <path d="M44 36 v6 M41 39 h6" fill="none" stroke="#8a3a1e" strokeWidth="2" />
      <path d="M8 14 V6 M56 14 V6" fill="none" />
    </>
  ),
  'fair-wind': (
    <>
      <path d="M32 4 V33" fill="none" />
      <path d="M24 8 H40 Q46 18 40 28 H24 Q30 18 24 8 Z" fill="#fbf7ec" />
      <path d="M20 33 H46 L41 38 H25 Z" fill="#8a5a2e" />
      <path
        d="M4 14 h12 q4 0 4 -3 M2 22 h14 M6 30 h10 q3 0 3 3"
        fill="none"
        stroke="#4f6b2a"
        strokeWidth="1.4"
      />
      {WAVES}
    </>
  ),
} as const satisfies Record<SeaEventKind, ReactNode>
