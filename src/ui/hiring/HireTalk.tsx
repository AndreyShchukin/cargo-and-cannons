import { useState, type ReactNode } from 'react'
import type { PortId } from '../../data/ports.ts'
import { formatAmount } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { Person } from '../people/Person.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import type { Guest } from './guests.ts'
import { quoted } from './talkText.ts'
import { HireStage, TableTop } from './HireStage.tsx'

type HireTalkProps = {
  guest: Guest
  portId: PortId
  gold: number
  onHire: () => void
  onLeave: () => void
}

/** A talk with one person: his terms are always in view, the questions are only for the curious. */
export const HireTalk = ({ guest, portId, gold, onHire, onLeave }: HireTalkProps) => {
  const [asked, setAsked] = useState<string | undefined>(undefined)
  const answer = guest.questions.find(({ ask }) => ask === asked)?.answer
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-6 short:flex-row! short:gap-4">
      <HireStage
        portId={portId}
        backdrop="counter"
        className="hire-portrait h-[220px] sm:h-[clamp(300px,100dvh-420px,480px)] sm:w-[38%] short:sticky short:top-0 short:h-[calc(100dvh-5.5rem)]! short:min-h-[190px] short:w-[30%]!"
      >
        <Person
          post={guest.post}
          name={guest.name}
          portId={portId}
          className="hire-portrait-figure"
        />
        <TableTop isBare />
      </HireStage>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-3 short:gap-2!">
        <header>
          <h3 className="font-serif text-[22px] leading-tight font-bold text-stone-900 sm:text-[27px] short:text-xl!">
            {guest.name}
          </h3>
          <p className="text-sm text-stone-600">
            {guest.title} · {guest.about}
          </p>
        </header>
        <p aria-live="polite" className="hire-speech">
          {quoted(answer ?? guest.greeting)}
        </p>
        <ul className="grid grid-cols-1 gap-1.5 min-[340px]:max-sm:grid-cols-2 short:grid-cols-3!">
          {guest.questions.map(({ ask }, index) => (
            <li
              key={ask}
              className={index === 0 ? 'min-[340px]:max-sm:col-span-2 short:col-span-1!' : ''}
            >
              <button
                type="button"
                onClick={() => setAsked(ask)}
                aria-pressed={asked === ask}
                className={`flex min-h-11 w-full items-center gap-2 rounded-md border border-[#c9ad7a] bg-[#f3e6c6] px-3 text-left font-serif text-[15px] text-stone-900 hover:bg-[#f7ecd0] sm:text-[17px] short:px-2 short:text-sm! ${asked === ask ? 'opacity-60' : ''}`}
              >
                <span aria-hidden="true" className="text-[#8a5a2e]">
                  {asked === ask ? '✓' : '›'}
                </span>
                {ask}
              </button>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-[1.6fr_1fr_1fr] divide-x divide-[#dcc79c] rounded-md border border-[#cdb384] bg-[#f6ecd2]">
          <Fact label="Що дає">{guest.gives}</Fact>
          <Fact label="Платня">{formatAmount(guest.wage)} на день</Fact>
          <Fact label="Завдаток">
            <Coin className="inline h-4 w-4 align-[-3px]" /> {formatAmount(guest.price)}
          </Fact>
        </dl>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onLeave}
            className={`min-h-12 whitespace-nowrap short:min-h-11 ${INK_BUTTON} text-base!`}
          >
            {guest.isHired ? 'До столу' : 'Не сьогодні'}
          </button>
          {!guest.isHired && (
            <button
              type="button"
              onClick={onHire}
              disabled={guest.blocker !== undefined}
              className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap short:min-h-11 ${SEAL_BUTTON}`}
            >
              По руках! <Coin className="h-5 w-5" /> {formatAmount(guest.price)}
            </button>
          )}
        </div>
        {guest.isHired ? null : guest.blocker ? (
          <p className={`text-sm ${LOSS_TEXT}`}>{guest.blocker}</p>
        ) : (
          <p className="text-[13px] text-stone-600">
            У гаманці лишиться {formatAmount(gold - guest.price)}.
          </p>
        )}
        {guest.terms.map((term) => (
          <p key={term} className="text-[13px] leading-snug text-stone-600">
            {term}
          </p>
        ))}
      </div>
    </div>
  )
}

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="px-2.5 py-1.5 sm:px-3 sm:py-2 short:py-1!">
    <dt className="text-xs text-stone-500">{label}</dt>
    <dd className="text-sm font-semibold text-stone-900 tabular-nums sm:text-base short:text-sm!">
      {children}
    </dd>
  </div>
)
