import type { Island } from '../../engine/island.ts'
import type { IslandLetter } from '../../state/island.ts'
import { SEAL_BUTTON } from '../theme.ts'
import { Overlay } from '../treasure/Overlay.tsx'
import { ILSE, letterText } from './islandText.ts'

type LetterCardProps = {
  letter: IslandLetter
  island: Island | undefined
  onRead: () => void
}

/** A letter handed over in port: from Ilse, or from don Enrique. */
export const LetterCard = ({ letter, island, onRead }: LetterCardProps) => {
  const { title, lines, button, from = ILSE } = letterText(letter, island)
  return (
    <Overlay
      titleId="letter-title"
      className="max-w-md gap-3 short:max-w-2xl short:gap-1.5 short:py-3! bg-[#f0e3c0]!"
    >
      <h2 id="letter-title" className="text-2xl font-bold text-stone-900">
        {title}
      </h2>
      {lines.map((line) => (
        <p key={line} className="text-lg leading-snug text-[#33241a] short:text-base">
          {line}
        </p>
      ))}
      <p className="text-right text-lg text-[#33241a] italic">{from}</p>
      <button type="button" autoFocus onClick={onRead} className={`${SEAL_BUTTON} min-h-11`}>
        {button}
      </button>
    </Overlay>
  )
}
