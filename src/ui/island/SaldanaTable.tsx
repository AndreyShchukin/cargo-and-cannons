import { useState } from 'react'
import type { SaldanaAnswer } from '../../data/saldana.ts'
import { SALDANA_ANSWERS } from '../../data/saldana.ts'
import { SEAL_BUTTON } from '../theme.ts'
import tableUrl from './art/table.svg?url'
import tallTableUrl from './art/table-tall.svg?url'
import { Quote } from './IslandParts.tsx'
import {
  ANSWER_BUTTON,
  ANSWER_LABEL,
  ANSWER_TEXT,
  DEAL_LINE,
  ENRIQUE,
  TABLE_LINE,
} from './saldanaText.ts'
import { TALL_TABLE, TablePainting, WIDE_TABLE, type TableArt } from './TablePainting.tsx'

/** The same table twice: wide for a screen, tall for a phone held upright. */
const PAINTINGS: readonly TableArt<SaldanaAnswer>[] = [
  {
    art: tableUrl,
    width: 1400,
    height: 610,
    className: WIDE_TABLE,
    things: {
      false: {
        box: { x: 350, y: 455, w: 140, h: 120 },
        name: { x: 388, y: 436, anchor: 'start' },
      },
      true: {
        box: { x: 520, y: 445, w: 385, h: 140 },
        name: { x: 730, y: 430, anchor: 'middle' },
      },
      none: {
        box: { x: 1090, y: 440, w: 110, h: 120 },
        name: { x: 1146, y: 425, anchor: 'end' },
      },
    },
  },
  {
    art: tallTableUrl,
    width: 810,
    height: 1000,
    className: TALL_TABLE,
    things: {
      false: { box: { x: 0, y: 860, w: 130, h: 135 }, name: { x: 12, y: 828, anchor: 'start' } },
      true: { box: { x: 160, y: 850, w: 385, h: 145 }, name: { x: 350, y: 748, anchor: 'middle' } },
      none: { box: { x: 700, y: 840, w: 110, h: 135 }, name: { x: 798, y: 828, anchor: 'end' } },
    },
  },
]

type SaldanaTableProps = {
  /** What was agreed, once it is. */
  settled: SaldanaAnswer | undefined
  onAnswer: (answer: SaldanaAnswer) => void
}

/** The table in Seville: three things on it to touch, and one answer that cannot be taken back. */
export const SaldanaTable = ({ settled, onAnswer }: SaldanaTableProps) => {
  const [picked, setPicked] = useState<SaldanaAnswer>()
  return (
    <article className="-mx-3 -my-3 flex min-h-0 flex-1 shrink-0 flex-col sm:-mx-5 sm:-my-4 short:-my-1.5! short:h-[calc(100dvh-5.5rem)] short:min-h-60 short:flex-none! short:flex-row!">
      <TablePainting
        paintings={PAINTINGS}
        things={settled ? [] : SALDANA_ANSWERS}
        labels={ANSWER_LABEL}
        picked={picked}
        onPick={setPicked}
      />
      <div
        aria-live="polite"
        className="flex min-h-[13rem] shrink-0 flex-col gap-2.5 border-t-2 border-[#8a6440] px-3 py-3 font-sans sm:min-h-36 sm:px-5 short:min-h-0! short:flex-1 short:overflow-y-auto short:border-t-0 short:border-l-2 short:py-2"
      >
        <Quote line={settled ? { text: DEAL_LINE[settled], who: ENRIQUE } : TABLE_LINE} />
        {!settled && !picked && (
          <p className="text-[15px] leading-snug text-stone-700 sm:text-base short:text-sm!">
            Відповідь на столі: торкнися компаса, мапи або келиха.
          </p>
        )}
        {!settled && picked && (
          <div className="mt-auto flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5 short:flex-col! short:items-stretch! short:gap-2!">
            <p className="text-[15px] leading-snug text-stone-800 sm:text-base short:text-sm!">
              {ANSWER_TEXT[picked]} <b>Передумати не можна.</b>
            </p>
            <button
              type="button"
              onClick={() => onAnswer(picked)}
              className={`${SEAL_BUTTON} min-h-11 shrink-0 whitespace-nowrap`}
            >
              {ANSWER_BUTTON[picked]}
            </button>
          </div>
        )}
        {settled && (
          <p className="text-[15px] leading-snug text-stone-700 sm:text-base short:text-sm!">
            {settled === 'none'
              ? 'Беатріс візьметься за уривки сама.'
              : 'Шосту сторінку Беатріс прочитає в школі на острові.'}
          </p>
        )}
      </div>
    </article>
  )
}
