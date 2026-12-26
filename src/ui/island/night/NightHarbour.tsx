import { useState } from 'react'
import { NIGHT_WAYS, type NightWay } from '../../../data/bellNight.ts'
import type { Island } from '../../../engine/island.ts'
import type { GameState } from '../../../state/game.ts'
import { nightView, type NightView } from '../../../state/bellNight.ts'
import { SEAL_BUTTON } from '../../theme.ts'
import { IslandScene, type IslandSpot } from '../IslandScene.tsx'
import { isWayOpen, NIGHT_LINE, WAY_BUTTON, WAY_NAME, wayNote, wayState } from './nightText.ts'
import { NIGHT_PICTURE, NIGHT_SCREEN, NIGHT_TEXT, NightPanel } from './NightPanel.tsx'

/** Where in the painted harbour each way begins: the hall, the dark tower, the fort. */
const SPOTS: readonly IslandSpot<NightWay>[] = [
  { id: 'seals', label: WAY_NAME.seals, at: { x: 512, y: 246 }, box: { x: 414, y: 96, w: 196, h: 330 } },
  { id: 'lights', label: WAY_NAME.lights, at: { x: 206, y: 176 }, box: { x: 50, y: 88, w: 190, h: 110 } },
  { id: 'battle', label: WAY_NAME.battle, at: { x: 850, y: 214 }, box: { x: 760, y: 160, w: 320, h: 110 } },
]

/** The way looked at first: the gentlest one that is open. */
const firstWay = (view: NightView): NightWay =>
  NIGHT_WAYS.find((way) => isWayOpen(way, view)) ?? 'battle'

type NightHarbourProps = {
  game: GameState
  island: Island
  onWay: (way: NightWay) => void
}

/** The harbour in the dark with the king's lanterns on the water, and three places to meet them from. */
export const NightHarbour = ({ game, island, onWay }: NightHarbourProps) => {
  const view = nightView(game)
  const [way, setWay] = useState<NightWay>(() => (view ? firstWay(view) : 'battle'))
  if (!view) return null
  const isOpen = isWayOpen(way, view)
  const { who, text } = NIGHT_LINE[way]
  return (
    <article className={NIGHT_SCREEN}>
      <IslandScene
        island={island}
        label="Нічна гавань: як зустріти ескадру"
        shipType={game.ship.type}
        squadron={view.ships}
        spots={SPOTS.map((spot) => ({ ...spot, isCalling: isWayOpen(spot.id, view) }))}
        picked={way}
        onPick={setWay}
        wideClass={NIGHT_PICTURE}
      />
      <NightPanel
        who={who}
        line={text}
        action={
          <button
            type="button"
            disabled={!isOpen}
            onClick={() => onWay(way)}
            className={`${SEAL_BUTTON} min-h-11 w-full whitespace-nowrap disabled:opacity-50`}
          >
            {WAY_BUTTON[way]}
          </button>
        }
      >
        <p className={NIGHT_TEXT}>
          <b>
            {WAY_NAME[way]}, {wayState(way, view)}.
          </b>{' '}
          {wayNote(way, view)}
        </p>
      </NightPanel>
    </article>
  )
}
