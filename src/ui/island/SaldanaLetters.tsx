import { useState } from 'react'
import type { Saldana } from '../../engine/saldana.ts'
import { INK_BUTTON } from '../theme.ts'
import { saldanaLetter } from './saldanaText.ts'

type SaldanaLettersProps = { saldana: Saldana; onBack: () => void }

/** Don Enrique's letters, the latest on top, to leaf through. */
export const SaldanaLetters = ({ saldana, onBack }: SaldanaLettersProps) => {
  const read = saldana.traces.slice(0, saldana.lettersRead)
  const [open, setOpen] = useState(read.length - 1)
  const trace = read[open]
  if (!trace) return null
  const { title, lines, from } = saldanaLetter(open, trace)
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3 sm:flex-none short:max-w-none short:flex-row">
      <nav
        aria-label="Його листи"
        className="flex shrink-0 flex-wrap items-center gap-2 font-sans short:w-40 short:content-start"
      >
        {read.map((_, index) => (
          <button
            key={index}
            type="button"
            aria-label={`Лист ${index + 1}`}
            aria-pressed={open === index}
            onClick={() => setOpen(index)}
            className={`${INK_BUTTON} h-11 w-11 px-0! ${open === index ? 'border-[#5a3a20]! bg-[#e2cd9a]!' : ''}`}
          >
            {index + 1}
          </button>
        ))}
        <button
          type="button"
          onClick={onBack}
          className={`${INK_BUTTON} ml-auto min-h-11 whitespace-nowrap short:ml-0 short:w-full`}
        >
          До мапи
        </button>
      </nav>
      <section className="flex min-w-0 flex-1 -rotate-[0.4deg] flex-col gap-3 rounded-sm border border-[#b89a6a] bg-[#f0e3c0] px-5 py-5 shadow-[0_6px_14px_rgba(60,35,15,.35)] sm:px-8 sm:py-7 short:rotate-0 short:gap-2 short:py-3">
        <h2 className="text-2xl font-bold text-stone-900 short:text-xl">{title}</h2>
        {lines.map((line) => (
          <p key={line} className="text-lg leading-snug text-[#33241a] short:text-base">
            {line}
          </p>
        ))}
        <p className="text-right text-lg text-[#33241a] italic short:text-base">{from}</p>
      </section>
    </article>
  )
}
