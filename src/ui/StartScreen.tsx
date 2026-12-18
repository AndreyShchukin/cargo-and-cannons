import { useState, type CSSProperties } from 'react'
import type { GameSetup, GameState } from '../state/game.ts'
import { CabinScene } from './CabinScene.tsx'
import { CaptainSetup } from './CaptainSetup.tsx'
import { MAP_CURSOR, PICK_CURSOR } from './map/cursors.ts'

type StartScreenProps = {
  /** The game kept in the browser, if there is one to go back to. */
  saved: GameState | undefined
  onContinue: () => void
  onStart: (setup: GameSetup) => void
}

const CURSORS = { '--cursor-quill': MAP_CURSOR, '--cursor-pick': PICK_CURSOR } as CSSProperties

export const StartScreen = ({ saved, onContinue, onStart }: StartScreenProps) => {
  const [isNewGame, setNewGame] = useState(false)
  return (
    <main className="themed-cursors fixed inset-0 overflow-hidden select-none" style={CURSORS}>
      <CabinScene
        saved={saved}
        onContinue={onContinue}
        onNewGame={() => setNewGame(true)}
        isSettingUp={isNewGame}
      />
      {isNewGame && (
        <CaptainSetup saved={saved} onStart={onStart} onBack={() => setNewGame(false)} />
      )}
    </main>
  )
}
