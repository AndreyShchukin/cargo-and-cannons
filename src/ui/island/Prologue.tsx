import { useEffect, useState } from 'react'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import campArt from './art/camp.svg?url'
import farewellArt from './art/farewell.svg?url'
import hoyArt from './art/hoy.svg?url'
import thingsTall from './art/valuables-tall.svg?url'
import thingsWide from './art/valuables-wide.svg?url'
import { ISLAND_NAME } from './islandText.ts'

/** How long the hoy takes to sail out of the picture, as in index.css. */
const SAIL_AWAY_MS = 1800

/** The three layers of the view are cut alike, so that people stand on the quay on any screen. */
const LAYER =
  'absolute inset-0 h-full w-full max-w-none object-cover object-[39%_100%] sm:object-[94%_100%] short:object-[0%_100%]!'

/** The first thing a new captain sees: the island, the people on the quay, and their thousand ducats. */
export const Prologue = ({ onDone }: { onDone: () => void }) => {
  const [isLeaving, setLeaving] = useState(false)
  useEffect(() => {
    if (!isLeaving) return
    const timer = setTimeout(onDone, SAIL_AWAY_MS)
    return () => clearTimeout(timer)
  }, [isLeaving, onDone])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onDone()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])
  return (
    <main
      className={`themed-cursors fixed inset-0 flex flex-col overflow-hidden bg-[#3f5b62] ${isLeaving ? 'prologue-leaving' : ''}`}
    >
      <div className="relative min-h-52 flex-1 overflow-hidden sm:absolute sm:inset-0 short:absolute! short:inset-y-0! short:left-[-15.5%]! short:w-[115.5%]">
        <img src={campArt} alt="" className={LAYER} />
        <img src={farewellArt} alt="" className={LAYER} />
        <img src={hoyArt} alt="" className={`prologue-hoy ${LAYER}`} />
        {/* On an upright phone the painted sea ends above the letter: it fades into deep water. */}
        <div className="absolute inset-x-0 bottom-0 h-28 bg-linear-to-b from-transparent to-[#3f5b62] sm:hidden" />
      </div>
      <p className="absolute top-[max(1rem,env(safe-area-inset-top))] left-5 max-w-56 font-serif text-lg leading-snug text-[#24343a] sm:top-9 sm:left-12 sm:max-w-none sm:text-2xl short:top-3.5! short:left-5! short:max-w-56! short:text-base!">
        {ISLAND_NAME}, осінь 1599 року
      </p>
      <section
        aria-labelledby="prologue-title"
        className="prologue-letter relative mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] flex shrink-0 flex-col overflow-y-auto rounded-sm bg-[#f0e3c0] shadow-2xl shadow-black/50 max-sm:-mt-2 max-sm:max-h-[66dvh] sm:absolute sm:top-11 sm:right-11 sm:bottom-11 sm:m-0 sm:w-[430px] short:top-3! short:right-3! short:bottom-3! short:w-[404px]!"
      >
        <picture className="block shrink-0 bg-[#d8c9a2]">
          <source media="(min-width: 640px) and (min-height: 501px)" srcSet={thingsTall} />
          <img
            src={thingsWide}
            alt="Монети, обручка, ґудзики та срібна ложка на парусині"
            className="h-36 w-full object-cover sm:h-[min(330px,36dvh)] short:h-28!"
          />
        </picture>
        <div className="flex flex-1 flex-col gap-2.5 px-5 py-4 font-serif text-lg leading-snug text-[#33241a] sm:gap-3 sm:px-9 sm:pt-7 sm:pb-8 sm:text-[21px] sm:leading-normal short:gap-1.5! short:px-5! short:py-3! short:text-[15.5px]! short:leading-snug!">
          <h1 id="prologue-title" className="text-2xl font-bold sm:text-[32px] short:text-xl!">
            Тисяча дукатів
          </h1>
          <p>Обручка Ілзе, ґудзики Томе, срібна ложка, яку ніхто не визнав своєю.</p>
          <p>
            Сорок людей стоять на березі й дивляться, як ти відпливаєш. Ніхто не просить
            повернутися. Просять привезти зерна.
          </p>
          <div className="mt-auto flex gap-2.5 pt-1 font-sans text-base">
            <button type="button" onClick={onDone} className={`${INK_BUTTON} min-h-11 px-4!`}>
              Пропустити
            </button>
            <button
              type="button"
              autoFocus
              disabled={isLeaving}
              onClick={() => setLeaving(true)}
              className={`${SEAL_BUTTON} min-h-11 flex-1 whitespace-nowrap`}
            >
              Відпливти
            </button>
          </div>
        </div>
      </section>
    </main>
  )
}
