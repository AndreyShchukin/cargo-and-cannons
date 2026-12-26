import { useState } from 'react'
import type { EndingId } from '../../../data/endings.ts'
import type { Island } from '../../../engine/island.ts'
import { Figure } from '../../people/Person.tsx'
import { SEAL_BUTTON } from '../../theme.ts'
import { FOLK_LOOKS } from '../islandLooks.ts'
import { IslandScene, type IslandSpot } from '../IslandScene.tsx'
import { NIGHT_PICTURE, NIGHT_SCREEN, NIGHT_TEXT } from '../night/NightPanel.tsx'
import {
  ENDING_NAME,
  ENDING_NEWS,
  FOLK_IDS,
  FOLK_NAME,
  FOLK_TEXT,
  type FolkId,
} from './endingText.ts'

/** Where each of them is to be found in the harbour, or where the empty place is. */
const FOLK_AT: Record<FolkId, Pick<IslandSpot<FolkId>, 'at' | 'box'>> = {
  yusuf: { at: { x: 92, y: 98 }, box: { x: 40, y: 80, w: 110, h: 110 } },
  beatris: { at: { x: 200, y: 216 }, box: { x: 150, y: 198, w: 100, h: 228 } },
  pieter: { at: { x: 330, y: 300 }, box: { x: 274, y: 282, w: 110, h: 144 } },
  ilse: { at: { x: 512, y: 246 }, box: { x: 450, y: 180, w: 124, h: 246 } },
  nino: { at: { x: 436, y: 448 }, box: { x: 390, y: 428, w: 96, h: 110 } },
  tome: { at: { x: 1000, y: 290 }, box: { x: 900, y: 270, w: 200, h: 170 } },
}

const SPOTS: readonly IslandSpot<FolkId>[] = FOLK_IDS.map((id) => ({
  id,
  label: FOLK_NAME[id],
  ...FOLK_AT[id],
}))

type EpilogueProps = { island: Island; ending: EndingId; onDone: () => void }

/** The harbour under its last flag, and what became of everybody in it. */
export const Epilogue = ({ island, ending, onDone }: EpilogueProps) => {
  const [who, setWho] = useState<FolkId>()
  const [seen, setSeen] = useState<readonly FolkId[]>([])
  const meet = (id: FolkId) => {
    setWho(id)
    if (!seen.includes(id)) setSeen([...seen, id])
  }
  const next = FOLK_IDS.find((id) => !seen.includes(id))
  return (
    <article className={NIGHT_SCREEN}>
      <IslandScene
        island={island}
        label="Гавань: хто де тепер"
        spots={SPOTS}
        picked={who}
        onPick={meet}
        wideClass={NIGHT_PICTURE}
      />
      <div
        aria-live="polite"
        className="flex min-h-44 shrink-0 flex-col gap-2.5 bg-[#fbf5e4] px-3.5 py-3 font-sans sm:min-h-36 sm:flex-row sm:items-center sm:gap-5 sm:px-5 short:min-h-0! short:flex-1 short:flex-col! short:items-stretch! short:gap-2! short:overflow-y-auto short:px-3! short:py-2!"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
          {who && (
            <span
              aria-hidden="true"
              className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[#8a6440] bg-[#c9b68c] short:h-12 short:w-12"
            >
              <Figure
                look={FOLK_LOOKS[who]}
                className="absolute top-0 left-1/2 w-24 -translate-x-1/2 short:w-18"
              />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="font-serif text-xl leading-tight font-bold text-stone-900 short:text-lg">
              {who ? FOLK_NAME[who] : ENDING_NAME[ending]}
            </h2>
            <p className={NIGHT_TEXT}>
              {who
                ? FOLK_TEXT[ending][who]
                : `${ENDING_NEWS[ending]} Торкнися імені в гавані, щоб дізнатися, хто як живе далі.`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => (next ? meet(next) : onDone())}
          className={`${SEAL_BUTTON} mt-auto min-h-11 shrink-0 whitespace-nowrap sm:mt-0 sm:min-w-44 short:mt-auto`}
        >
          {next ? `${who ? 'Далі' : 'Почати'}: ${FOLK_NAME[next]}` : 'Жити далі'}
        </button>
      </div>
    </article>
  )
}
