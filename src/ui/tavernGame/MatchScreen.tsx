import type { TavernGameId } from '../../data/tavernGames.ts'
import type { TavernMatch } from '../../engine/games/tavernTable.ts'
import type { GameState } from '../../state/game.ts'
import { AimPlay } from './AimPlay.tsx'
import { AlquerquePlay } from './AlquerquePlay.tsx'
import { BikkelenPlay } from './BikkelenPlay.tsx'
import type { TavernGameActions } from './GameCorner.tsx'
import { KarutaPlay } from './KarutaPlay.tsx'
import { MillPlay } from './MillPlay.tsx'
import { MorraPlay } from './MorraPlay.tsx'
import { PachisiPlay } from './PachisiPlay.tsx'
import { PatolliPlay } from './PatolliPlay.tsx'
import { RimauPlay } from './RimauPlay.tsx'
import { SevensPlay } from './SevensPlay.tsx'
import { SowingPlay } from './SowingPlay.tsx'
import { TablutPlay } from './TablutPlay.tsx'
import { TrictracPlay } from './TrictracPlay.tsx'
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
    case 'mill':
      return <MillPlay game={game} match={match} actions={actions} />
    case 'tablut':
      return <TablutPlay game={game} match={match} actions={actions} />
    case 'trictrac':
      return <TrictracPlay game={game} match={match} actions={actions} />
    case 'pachisi':
      return <PachisiPlay game={game} match={match} actions={actions} />
    case 'rimau':
      return <RimauPlay game={game} match={match} actions={actions} />
    case 'karuta':
      return <KarutaPlay game={game} match={match} actions={actions} />
    case 'patolli':
      return <PatolliPlay game={game} match={match} actions={actions} />
    case 'mangala':
    case 'oware':
    case 'sungka':
    case 'mpale':
      return <SowingPlay game={game} match={match} actions={actions} />
    case 'shoveGroat':
    case 'trouMadame':
      return <AimPlay game={game} match={match} actions={actions} />
  }
}
