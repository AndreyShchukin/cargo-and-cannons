import { useEffect } from 'react'
import { playSound } from '../../audio/sounds.ts'
import { GOODS } from '../../data/goods.ts'
import type { StormRun } from '../../engine/stormGame.ts'
import type { GameState } from '../../state/game.ts'
import { goodAtStake, stakeOf } from '../../state/storm.ts'
import { SeaEventScene } from '../map/SeaEventScene.tsx'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { Overlay } from '../treasure/Overlay.tsx'
import { StormGame } from './StormGame.tsx'

export type StormActions = {
  takeHelm: () => void
  /** Leave it to the crew: chance decides what is lost. */
  trustCrew: () => void
  finish: (run: StormRun) => void
}

type StormMeetingProps = { game: GameState; actions: StormActions }

/** A storm coming down on the ship: the captain takes the helm, or leaves it to the crew. */
export const StormMeeting = ({ game, actions }: StormMeetingProps) => {
  const { storm, ship } = game
  if (!storm) return null
  if (storm.stage === 'sighted') return <SightedCard game={game} actions={actions} />
  const goodId = goodAtStake(game)
  return (
    <StormGame
      seed={storm.seed}
      shipType={ship.type}
      stake={stakeOf(game)}
      goodName={goodId && GOODS[goodId].name}
      onFinish={actions.finish}
      onCannotShow={actions.trustCrew}
    />
  )
}

const BEFORE = { kind: 'storm', hullLost: 0 } as const

const SightedCard = ({ game, actions }: StormMeetingProps) => {
  useEffect(() => playSound({ sound: 'storm', volume: 0.6 }), [])
  return (
    <Overlay titleId="storm-title" className="max-w-lg gap-3 short:max-w-4xl">
      <div className="flex flex-col gap-3 short:flex-row short:gap-4">
        <div className="w-full shrink-0 self-start short:w-1/2">
          <SeaEventScene event={BEFORE} shipType={game.ship.type} still={false} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3 text-center short:gap-2 short:text-left">
          <h2 id="storm-title" className="text-2xl font-bold text-stone-900">
            Насувається шторм
          </h2>
          <p className="text-balance text-stone-700 italic">
            Небо чорніє, вітер зриває піну з хвиль. Стерновий озирається на тебе.
          </p>
          <ul className="flex flex-col gap-1 font-sans text-sm text-stone-800">
            <li>
              <b>Сам біля керма</b>: проведеш корабель повз усі хвилі, і втрат не буде.
            </li>
            <li>
              <b>Команда</b>: впорається без тебе, а що забере море, вирішить випадок.
            </li>
          </ul>
          <div className="flex flex-wrap items-center justify-center gap-2 short:justify-start">
            <button
              type="button"
              autoFocus
              onClick={actions.takeHelm}
              className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
            >
              Стати до керма
            </button>
            <button
              type="button"
              onClick={actions.trustCrew}
              className={`${INK_BUTTON} min-h-11 whitespace-nowrap`}
            >
              Довірити команді
            </button>
          </div>
        </div>
      </div>
    </Overlay>
  )
}
