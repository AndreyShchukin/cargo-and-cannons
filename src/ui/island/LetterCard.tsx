import type { Island } from '../../engine/island.ts'
import type { IslandLetter } from '../../state/island.ts'
import { SEAL_BUTTON } from '../theme.ts'
import { Overlay } from '../treasure/Overlay.tsx'
import { letterText } from './islandText.ts'

type LetterCardProps = {
  letter: IslandLetter
  island: Island | undefined
  onRead: () => void
}

/** A letter from Ilse, handed over in port. */
export const LetterCard = ({ letter, island, onRead }: LetterCardProps) => {
  const { title, lines, button } = letterText(letter, island)
  return (
    <Overlay titleId="letter-title" className="max-w-md gap-3 bg-[#f0e3c0]!">
      <h2 id="letter-title" className="text-2xl font-bold text-stone-900">
        {title}
      </h2>
      {lines.map((line) => (
        <p key={line} className="text-lg leading-snug text-[#33241a]">
          {line}
        </p>
      ))}
      <p className="text-right text-lg text-[#33241a] italic">Ілзе, повитуха</p>
      <button type="button" autoFocus onClick={onRead} className={`${SEAL_BUTTON} min-h-11`}>
        {button}
      </button>
    </Overlay>
  )
}
