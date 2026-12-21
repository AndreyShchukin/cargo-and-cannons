import type { BankPortId } from '../../data/bank.ts'
import {
  contractsAllowed,
  DEPOSIT_DAYS,
  drawable,
  LOAN_DAYS,
  loanDue,
  offeredRate,
} from '../../engine/bank.ts'
import { levelOf } from '../../engine/career.ts'
import { customerOf, type GameState } from '../../state/game.ts'
import { formatRate } from '../bankText.ts'
import { formatDucats } from '../format.ts'
import type { BankSpotId } from './bankSpots.ts'

/** What each place in the hall holds right now, in a few words. */
export const spotNotes = (game: GameState, portId: BankPortId): Record<BankSpotId, string> => {
  const customer = customerOf(game, portId)
  const best = Math.max(
    ...DEPOSIT_DAYS.map((days) =>
      offeredRate(game.bank, customer, 'deposit', portId, days, game.day),
    ),
  )
  const cheapest = Math.min(
    ...LOAN_DAYS.map((days) => offeredRate(game.bank, customer, 'loan', portId, days, game.day)),
  )
  const allowed = contractsAllowed(levelOf(game.career))
  const owed = loanDue(game.bank)
  return {
    board: `вклад до ${formatRate(best)} · позика від ${formatRate(cheapest)}`,
    banker: 'новий договір вкладу чи позики',
    chest: `${game.bank.contracts.length} з ${allowed}${owed > 0 ? ` · борг ${formatDucats(owed)}` : ''}`,
    vault: `${formatDucats(drawable(game.bank))} на зберіганні, 0%`,
  }
}
