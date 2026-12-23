import type { TavernGameId } from '../../data/tavernGames.ts'
import type { TavernMatch } from '../../engine/games/tavernTable.ts'
import type { GameState } from '../../state/game.ts'
import { AimPlay } from './AimPlay.tsx'
import { AlquerquePlay } from './AlquerquePlay.tsx'
import { BikkelenPlay } from './BikkelenPlay.tsx'
import type { TavernGameActions } from './GameCorner.tsx'
import { MorraPlay } from './MorraPlay.tsx'
import { SevensPlay } from './SevensPlay.tsx'
import { ZaraPlay } from './ZaraPlay.tsx'

/** What the screen of one game is given; its table is that game's. */
export type PlayProps<Id extends TavernGameId> = {
  game: GameState
  match: Extract<TavernMatch, { gameId: Id }>
  actions: TavernGameActions
}

type MatchScreenProps = { game: GameState; match: TavernMatch; actions: TavernGameActions }

/** The match in progress, on the table that belongs to its game. */
export const MatchScreen = ({ game, match, actions }: MatchScreenProps) => {
  switch (match.gameId) {
    case 'alquerque':
      return <AlquerquePlay game={game} match={match} actions={actions} />
    case 'bikkelen':
      return <BikkelenPlay game={game} match={match} actions={actions} />
    case 'morra':
      return <MorraPlay game={game} match={match} actions={actions} />
    case 'zara':
      return <ZaraPlay game={game} match={match} actions={actions} />
    case 'sevens':
      return <SevensPlay game={game} match={match} actions={actions} />
    case 'shoveGroat':
    case 'trouMadame':
      return <AimPlay game={game} match={match} actions={actions} />
  }
}
