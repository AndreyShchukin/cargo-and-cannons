import { rankOf } from '../../engine/career.ts'
import { npcMates } from '../../engine/npcCaptains.ts'
import { matesLine } from '../matesText.ts'
import type { NpcShip } from '../../engine/fleet.ts'
import type { GameState } from '../../state/game.ts'
import { captainLine, captainSkillsLine } from './captainText.ts'

/**
 * The foe captain as the lookouts make him out: his name if he is famous and
 * his level, sharper with each rank of the sharp lookout; his best skills from
 * the second rank on.
 */
export const CaptainNote = ({ game, ship }: { game: GameState; ship: NpcShip }) => {
  const lookout = rankOf(game.career, 'sharpLookout')
  const skills = captainSkillsLine(ship, lookout)
  const mates = matesLine(npcMates(ship))
  return (
    <div className="rounded border border-[#7b3306]/30 bg-[#fbf5e4]/70 px-3 py-2 text-center">
      <p className="m-0 text-base font-semibold text-stone-900">{captainLine(ship, lookout)}</p>
      <p className="m-0 font-sans text-xs text-stone-600">
        {skills ?? 'Його навички розгледить пильний марсовий другого рангу.'}
      </p>
      {mates && <p className="m-0 font-sans text-xs text-stone-700">{mates}</p>}
    </div>
  )
}
