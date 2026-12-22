import { OFFICER_ROLES, OFFICERS, TEAM_BONUS } from '../data/crew.ts'
import { isFullTeam, type Crew } from '../engine/crew.ts'
import { GAIN_TEXT } from './theme.ts'

/** How near the crew is to a full set of helpers, who is missing, and what the set gives. */
export const TeamNote = ({ crew }: { crew: Crew }) => {
  if (isFullTeam(crew))
    return (
      <p className={`font-sans text-xs ${GAIN_TEXT}`}>
        Команда повна: кожен помічник дає на {TEAM_BONUS}% більше користі.
      </p>
    )
  const missing = OFFICER_ROLES.filter((role) => !crew[role])
  return (
    <p className="font-sans text-xs text-stone-600">
      Помічників {OFFICER_ROLES.length - missing.length} з {OFFICER_ROLES.length}. Бракує:{' '}
      {missing.map((role) => OFFICERS[role].title.toLowerCase()).join(', ')}. Усі п’ятеро разом дають
      на {TEAM_BONUS}% більше користі кожен.
    </p>
  )
}
