import type { ReactNode } from 'react'
import type { ResidentId } from '../../../data/village.ts'
import { Figure } from '../../people/Person.tsx'
import { RESIDENT_LOOKS } from '../islandLooks.ts'
import { RESIDENTS } from '../islandText.ts'

/** The night's scenes fill the screen: the picture over the words, or beside them on a phone lying down. */
export const NIGHT_SCREEN =
  '-mx-3 -my-3 flex min-h-0 flex-1 shrink-0 flex-col sm:-mx-5 sm:-my-4 short:-mx-3! short:-my-2! short:flex-row!'

/** The picture's part of it. */
export const NIGHT_PICTURE =
  'min-h-72 w-full flex-1 border-b-2 border-[#8a6440] sm:aspect-[1112/500] sm:max-h-[calc(100dvh-22rem)] sm:flex-none short:aspect-auto! short:h-auto! short:max-h-none! short:min-h-0! short:w-[62%]! short:border-r-2 short:border-b-0'

export const NIGHT_TEXT = 'text-[15px] leading-snug text-stone-800 sm:text-base short:text-sm!'

type NightPanelProps = {
  who: ResidentId
  line: string
  children?: ReactNode
  /** What the captain can do about it, at the foot of the panel. */
  action?: ReactNode
}

/** Somebody of the island speaks, and the captain answers with a button. */
export const NightPanel = ({ who, line, children, action }: NightPanelProps) => (
  <div
    aria-live="polite"
    className="flex shrink-0 flex-col gap-2.5 bg-[#fbf5e4] px-3.5 py-3 font-sans sm:min-h-36 sm:flex-row sm:items-center sm:gap-5 sm:px-5 short:min-h-0! short:flex-1 short:flex-col! short:items-stretch! short:gap-2! short:overflow-y-auto short:px-3! short:py-2!"
  >
    <figure className="flex items-center gap-3 sm:w-[42%] sm:shrink-0 short:w-auto!">
      <span
        aria-hidden="true"
        className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#8a6440] bg-[#c9b68c] short:hidden"
      >
        <Figure
          look={RESIDENT_LOOKS[who]}
          className="absolute top-0 left-1/2 w-20 -translate-x-1/2"
        />
      </span>
      <span>
        <blockquote className="font-serif text-base leading-snug text-[#4a3420] italic sm:text-lg short:text-base!">
          «{line}»
        </blockquote>
        <figcaption className="text-sm text-stone-600">{RESIDENTS[who]}</figcaption>
      </span>
    </figure>
    <div className="flex min-w-0 flex-1 flex-col gap-2">{children}</div>
    {action && <div className="flex shrink-0 flex-col gap-2 short:mt-auto">{action}</div>}
  </div>
)
