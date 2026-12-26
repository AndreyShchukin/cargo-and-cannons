import { useState } from 'react'
import type { GameState } from '../../../state/game.ts'
import { nightView } from '../../../state/bellNight.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../../theme.ts'
import letterUrl from '../art/letter.svg?url'
import tallLetterUrl from '../art/letter-tall.svg?url'
import { SIGN_TEXT } from '../ending/endingText.ts'
import { Quote } from '../IslandParts.tsx'
import { TALL_TABLE, TablePainting, WIDE_TABLE, type TableArt } from '../TablePainting.tsx'
import {
  LETTER_LABEL,
  LETTER_LINE,
  LETTER_TEXT,
  LETTER_THINGS,
  shipsInWords,
  WAY_NAME,
  wayState,
  type LetterThing,
} from './nightText.ts'

const PAINTINGS: readonly TableArt<LetterThing>[] = [
  {
    art: letterUrl,
    width: 1400,
    height: 610,
    className: WIDE_TABLE,
    things: {
      treaty: { box: { x: 352, y: 440, w: 166, h: 146 }, name: { x: 432, y: 424, anchor: 'middle' } },
      pen: { box: { x: 868, y: 390, w: 110, h: 176 }, name: { x: 906, y: 372, anchor: 'middle' } },
      candle: { box: { x: 1006, y: 400, w: 108, h: 146 }, name: { x: 1064, y: 372, anchor: 'start' } },
    },
  },
  {
    art: tallLetterUrl,
    width: 810,
    height: 1000,
    className: TALL_TABLE,
    things: {
      treaty: { box: { x: 24, y: 850, w: 160, h: 146 }, name: { x: 24, y: 806, anchor: 'start' } },
      pen: { box: { x: 508, y: 800, w: 110, h: 176 }, name: { x: 560, y: 762, anchor: 'middle' } },
      candle: { box: { x: 646, y: 800, w: 108, h: 156 }, name: { x: 798, y: 762, anchor: 'end' } },
    },
  },
]

type KingsTableProps = { game: GameState; onBurn: () => void; onSign: () => void }

/** The king's letter in the town hall: the old treaty to read, a pen to sign with, and a candle. */
export const KingsTable = ({ game, onBurn, onSign }: KingsTableProps) => {
  const [picked, setPicked] = useState<LetterThing>()
  const [isAsking, setAsking] = useState(false)
  /** The pen is in the ink: one more touch, and the city has a governor. */
  const [isSigning, setSigning] = useState(false)
  const view = nightView(game)
  if (!view) return null
  const pick = (thing: LetterThing) => {
    setPicked(thing)
    setAsking(false)
    setSigning(false)
  }
  return (
    <article className="-mx-3 -my-3 flex min-h-0 flex-1 shrink-0 flex-col sm:-mx-5 sm:-my-4 short:-my-1.5! short:h-[calc(100dvh-5.5rem)] short:min-h-60 short:flex-none! short:flex-row!">
      <TablePainting
        paintings={PAINTINGS}
        things={LETTER_THINGS}
        labels={LETTER_LABEL}
        picked={picked}
        onPick={pick}
      />
      <div
        aria-live="polite"
        className="flex min-h-[13rem] shrink-0 flex-col gap-2.5 border-t-2 border-[#8a6440] px-3 py-3 font-sans sm:min-h-36 sm:px-5 short:min-h-0! short:flex-1 short:overflow-y-auto short:border-t-0 short:border-l-2 short:py-2"
      >
        {!picked && !isAsking && <Quote line={LETTER_LINE} />}
        {isAsking ? (
          <ul className="flex flex-col gap-1 text-[15px] leading-snug text-stone-800 sm:text-base short:text-sm!">
            <li>За туманом стоїть {shipsInWords(view.ships)}. Зустріти їх можна трьома шляхами:</li>
            {(['seals', 'lights', 'battle'] as const).map((way) => (
              <li key={way}>
                <b>{WAY_NAME[way]}</b>: {wayState(way, view)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] leading-snug text-stone-800 sm:text-base short:text-sm!">
            {isSigning
              ? `${SIGN_TEXT.takes} Підпис назавжди.`
              : picked
                ? LETTER_TEXT[picked]
                : 'Лист короля лежить посередині столу. Торкнися старої угоди, пера або свічки.'}
          </p>
        )}
        <div className="mt-auto flex gap-2 sm:justify-end short:flex-col!">
          <button
            type="button"
            aria-pressed={isAsking}
            onClick={() => {
              setPicked(undefined)
              setSigning(false)
              setAsking(!isAsking)
            }}
            className={`${INK_BUTTON} min-h-11 flex-1 whitespace-nowrap sm:flex-none`}
          >
            {isAsking ? 'До листа' : 'Спитати раду'}
          </button>
          {picked === 'pen' && (
            <button
              type="button"
              onClick={() => (isSigning ? onSign() : setSigning(true))}
              className={`${isSigning ? SEAL_BUTTON : INK_BUTTON} min-h-11 flex-1 whitespace-nowrap sm:flex-none`}
            >
              {isSigning ? 'Підписати назавжди' : 'Умочити перо'}
            </button>
          )}
          {picked === 'candle' && (
            <button
              type="button"
              onClick={onBurn}
              className={`${SEAL_BUTTON} min-h-11 flex-1 whitespace-nowrap sm:flex-none`}
            >
              Спалити лист
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
