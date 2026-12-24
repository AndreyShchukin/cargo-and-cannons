import type { ReactNode } from 'react'
import type { GoodId } from '../../data/goods.ts'
import { GOODS } from '../../data/goods.ts'
import { EPOCHS } from '../../data/island.ts'
import { formatAmount } from '../format.ts'
import { GoodIcon } from '../GoodIcon.tsx'
import type { Line } from './islandText.ts'

/** The camp's mark: a tent. */
export const TentMark = ({ className }: { className: string }) => (
  <svg viewBox="0 0 40 44" className={className} aria-hidden="true">
    <path d="M4 38L20 8L36 38Z" fill="#e2d6b8" stroke="#5a3a20" strokeWidth="2" strokeLinejoin="round" />
    <path d="M15 38L20 20L25 38Z" fill="#3a2a18" />
    <path d="M20 8V3" stroke="#5a3a20" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

export const Chip = ({ children }: { children: ReactNode }) => (
  <li className="flex-1 rounded border border-amber-900/30 bg-[#f4e9cc]/90 px-2.5 py-1 text-center whitespace-nowrap sm:flex-none short:flex-none">
    {children}
  </li>
)

/** The five ages of the town, the first one lit. */
export const EpochTrack = ({ className = '' }: { className?: string }) => (
  <ol className={`grid grid-cols-5 font-sans text-xs sm:text-sm ${className}`}>
    {EPOCHS.map((name, index) => (
      <li
        key={name}
        aria-current={index === 0 ? 'step' : undefined}
        className={`relative pt-6 text-center leading-tight before:absolute before:top-2 before:h-[3px] before:bg-[#cdb88e] ${
          index === 0
            ? 'font-bold text-stone-900 before:left-1/2 before:right-0'
            : `text-stone-600 ${index === EPOCHS.length - 1 ? 'before:right-1/2 before:left-0' : 'before:inset-x-0'}`
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 ${
            index === 0
              ? 'border-[#3a2414] bg-[#5a3a20] ring-4 ring-[#e6cf98]'
              : 'border-[#b89a6a] bg-[#f3e8cf]'
          }`}
        />
        {name}
      </li>
    ))}
  </ol>
)

type SupplyBarProps = {
  goodId: GoodId
  /** What the bar counts, when it is not the good itself. */
  name?: string
  have: number
  total: number
  /** Units aboard; those that still fit are hatched. */
  aboard: number
}

/** How much of a good is there, how much more the hold can bring at once. */
export const SupplyBar = ({ goodId, name, have, total, aboard }: SupplyBarProps) => {
  const hatched = Math.min(aboard, Math.max(0, total - have))
  return (
    <div className="flex items-center gap-3">
      <GoodIcon goodId={goodId} className="h-11 w-11 shrink-0 short:h-9 short:w-9" />
      <div className="min-w-0 flex-1">
        <p className="mb-1 flex justify-between gap-2 text-sm sm:text-base short:text-sm!">
          <span className="font-semibold text-stone-900">{name ?? GOODS[goodId].name}</span>
          <span className="text-stone-600 tabular-nums">
            {formatAmount(Math.floor(have))} з {total}
            {aboard > 0 && `, у трюмі ${formatAmount(aboard)}`}
          </span>
        </p>
        <div
          aria-hidden="true"
          className="flex h-3 overflow-hidden rounded-full border border-[#b89a6a] bg-[#e4d3a8]"
        >
          <span className="bg-[#6f7a45]" style={{ width: `${(have / total) * 100}%` }} />
          <span
            className="bg-[repeating-linear-gradient(45deg,#a9ad72_0_5px,#c3c48e_5px_10px)]"
            style={{ width: `${(hatched / total) * 100}%` }}
          />
        </div>
      </div>
    </div>
  )
}

export const Quote = ({ line, className = '' }: { line: Line; className?: string }) => (
  <figure className={`font-serif ${className}`}>
    <blockquote className="text-base text-[#4a3420] italic sm:text-lg short:text-base!">
      «{line.text}»
    </blockquote>
    <figcaption className="font-sans text-sm text-stone-600">{line.who}</figcaption>
  </figure>
)

type PanelProps = { picture: ReactNode; title: string; children: ReactNode }

/** A picture over (on a phone held sideways, beside) what there is to read and do. */
export const Panel = ({ picture, title, children }: PanelProps) => (
  <article className="flex flex-1 shrink-0 flex-col overflow-hidden rounded border border-amber-900/30 bg-[#fbf5e4] short:flex-row">
    <div className="h-32 shrink-0 overflow-hidden border-b border-amber-900/30 sm:h-52 lg:h-64 short:h-auto! short:w-[34%] short:border-r short:border-b-0">
      {picture}
    </div>
    <div className="flex min-w-0 flex-1 flex-col gap-3 px-3.5 py-3 font-sans sm:px-5 sm:py-4 short:gap-2 short:px-4! short:py-2.5!">
      <h2 className="font-serif text-2xl leading-tight font-bold text-stone-900 short:text-xl">
        {title}
      </h2>
      {children}
    </div>
  </article>
)
