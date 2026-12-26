import { useCallback, useEffect, useState } from 'react'
import { playSound } from '../../audio/sounds.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { SLIDES, type Slide } from './slides.ts'
import { StoryFrame } from './StoryFrame.tsx'

/** How long the hoy takes to sail out of the last picture, as in index.css. */
const SAIL_AWAY_MS = 1800

type StoryProps = {
  /** The last button: what comes after the story. */
  lastLabel: string
  /** A story told again only closes: the hoy need not sail away. */
  isRetold?: boolean
  onDone: () => void
}

/** What happened before the game begins, in slides whose pictures move. */
export const Story = ({ lastLabel, isRetold = false, onDone }: StoryProps) => {
  const [index, setIndex] = useState(0)
  const [isLeaving, setLeaving] = useState(false)
  const slide = SLIDES[index] ?? SLIDES[0]
  const isLast = index === SLIDES.length - 1

  const forward = useCallback(() => {
    if (!isLast) setIndex(index + 1)
    else if (isRetold) onDone()
    else setLeaving(true)
  }, [index, isLast, isRetold, onDone])
  const back = useCallback(() => setIndex(Math.max(0, index - 1)), [index])

  useEffect(() => {
    if (!isLeaving) return
    const timer = setTimeout(onDone, SAIL_AWAY_MS)
    return () => clearTimeout(timer)
  }, [isLeaving, onDone])

  useEffect(() => {
    if (slide.id === 'storm') playSound({ sound: 'storm', volume: 0.7 })
  }, [slide.id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isLeaving) return
      if (event.key === 'Escape') {
        event.preventDefault()
        onDone()
      }
      if (event.key === 'ArrowRight' && !isLast) forward()
      if (event.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [back, forward, isLast, isLeaving, onDone])

  return (
    <StoryFrame
      titleId="story-title"
      picture={<Picture slide={slide} isLeaving={isLeaving} />}
      onSwipe={(step) => {
        if (step < 0) back()
        else if (!isLast) forward()
      }}
      corner={
        <button
          type="button"
          onClick={onDone}
          className={`${INK_BUTTON} min-h-11 bg-[#f4e9cc]! px-4! shadow-md`}
        >
          {isRetold ? 'Закрити' : 'Пропустити'}
        </button>
      }
    >
      <div key={slide.id} aria-live="polite" className="story-words flex flex-col gap-2">
        <h1
          id="story-title"
          className="text-2xl leading-tight font-bold sm:text-3xl short:text-2xl!"
        >
          {slide.title}
        </h1>
        {slide.text.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <div className="mt-auto flex items-center gap-3 pt-1 font-sans text-base">
        <Dots index={index} />
        {index > 0 && (
          <button
            type="button"
            onClick={back}
            disabled={isLeaving}
            className={`${INK_BUTTON} min-h-11 px-4!`}
          >
            Назад
          </button>
        )}
        <button
          type="button"
          autoFocus
          onClick={forward}
          disabled={isLeaving}
          className={`${SEAL_BUTTON} min-h-11 min-w-32 px-5! whitespace-nowrap`}
        >
          {isLast ? lastLabel : 'Далі'}
        </button>
      </div>
      {/* The other pictures come in while this one is read. */}
      <div hidden>
        {SLIDES[index + 1]?.layers.map(({ src }) => (
          <img key={src} src={src} alt="" />
        ))}
      </div>
    </StoryFrame>
  )
}

const Dots = ({ index }: { index: number }) => (
  <p
    className="mr-auto flex gap-1.5"
    role="img"
    aria-label={`Сторінка ${index + 1} з ${SLIDES.length}`}
  >
    {SLIDES.map(({ id }, each) => (
      <span
        key={id}
        className={`h-2 rounded-full transition-all duration-300 ${
          each === index
            ? 'w-5 bg-[#5a3a20]'
            : each < index
              ? 'w-2 bg-[#8a6440]'
              : 'w-2 bg-[#cdb88e]'
        }`}
      />
    ))}
  </p>
)

/** One slide's picture: its layers lie on one another and are cut alike. */
const Picture = ({ slide, isLeaving }: { slide: Slide; isLeaving: boolean }) => (
  <div
    key={slide.id}
    className={`story-picture absolute inset-0 ${isLeaving ? 'story-leaving' : ''}`}
  >
    {slide.layers.map(({ src, wideSrc, motion }) => (
      <picture key={src}>
        {wideSrc && (
          <source media="(min-aspect-ratio: 1/1) and (min-height: 501px)" srcSet={wideSrc} />
        )}
        <img
          src={src}
          alt=""
          draggable={false}
          style={{ objectPosition: `${slide.focus} 100%` }}
          className={`absolute inset-0 h-full w-full max-w-none object-cover ${motion ? `story-${motion}` : ''}`}
        />
      </picture>
    ))}
    {slide.weather === 'rain' && <div className="story-rain absolute -inset-[20%]" />}
    {slide.weather === 'compass' && <LostCompass />}
  </div>
)

/** The compass that finds no north near the iron mountain. */
const LostCompass = () => (
  <svg
    viewBox="-50 -50 100 100"
    className="absolute top-[max(1rem,env(safe-area-inset-top))] left-4 h-24 w-24 drop-shadow-lg sm:top-8 sm:left-8 sm:h-36 sm:w-36 short:top-4! short:left-4! short:h-24! short:w-24!"
    aria-hidden="true"
  >
    <circle r="46" fill="#8a6440" stroke="#3a2414" strokeWidth="3" />
    <circle r="37" fill="#f3e8cf" stroke="#5a3a20" strokeWidth="1.5" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
      <path
        key={angle}
        d={angle % 90 === 0 ? 'M0 -34V-25' : 'M0 -34V-30'}
        stroke="#5a3a20"
        strokeWidth="2"
        transform={`rotate(${angle})`}
      />
    ))}
    <g className="story-needle">
      <path d="M0 -26L5 0H-5Z" fill="#8a4a34" />
      <path d="M0 26L5 0H-5Z" fill="#5a6a70" />
    </g>
    <circle r="3.5" fill="#dcb45c" stroke="#3a2414" />
  </svg>
)
