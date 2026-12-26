import type { ReactNode } from 'react'
import { quoted } from '../hiring/talkText.ts'
import './deck.css'

type SaidProps = {
  face: ReactNode
  name: string
  about?: ReactNode
  words: string
  children?: ReactNode
}

/** Someone's face, name and words, and what can be asked of him. */
export const Said = ({ face, name, about, words, children }: SaidProps) => (
  <>
    <div className="deck-said">
      <span className="deck-face">{face}</span>
      <div className="min-w-0 flex-1">
        <p className="deck-name">
          <b>{name}</b> {about && <span>{about}</span>}
        </p>
        <p className="deck-words" aria-live="polite">
          {quoted(words)}
        </p>
      </div>
    </div>
    {children}
  </>
)
