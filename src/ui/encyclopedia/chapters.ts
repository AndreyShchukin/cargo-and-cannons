import { ESTATE_ARTICLES } from './estate.ts'
import { GAME_ARTICLES } from './games.ts'
import { GOOD_ARTICLES } from './goods.ts'
import { PEOPLE_ARTICLES } from './people.ts'
import { PORT_ARTICLES } from './ports.ts'
import { SEA_ARTICLES } from './sea.ts'
import { SHIP_ARTICLES } from './ships.ts'
import { STATE_ARTICLES } from './states.ts'
import { TRADE_ARTICLES } from './trade.ts'
import {
  CHAPTER_IDS,
  type Article,
  type ArticleRef,
  type Chapter,
  type ChapterId,
} from './types.ts'

/** The whole encyclopedia: every chapter with its articles. */
export const CHAPTERS = {
  ships: {
    id: 'ships',
    name: 'Кораблі',
    note: 'Від хоя до каракки',
    picture: { kind: 'art', art: 'hoy' },
    articles: SHIP_ARTICLES,
  },
  ports: {
    id: 'ports',
    name: 'Порти',
    note: 'Міста п’яти морських світів',
    picture: { kind: 'art', art: 'city' },
    articles: PORT_ARTICLES,
  },
  goods: {
    id: 'goods',
    name: 'Товари',
    note: 'Що, де й почім',
    picture: { kind: 'art', art: 'hold' },
    articles: GOOD_ARTICLES,
  },
  estate: {
    id: 'estate',
    name: 'Господарства',
    note: 'Склади, майстерні, земля',
    picture: { kind: 'art', art: 'village' },
    articles: ESTATE_ARTICLES,
  },
  states: {
    id: 'states',
    name: 'Держави',
    note: 'Корони та їхні порти',
    picture: { kind: 'state', stateId: 'spain' },
    articles: STATE_ARTICLES,
  },
  people: {
    id: 'people',
    name: 'Капітан і команда',
    note: 'Звання, навички, люди',
    picture: { kind: 'art', art: 'crew' },
    articles: PEOPLE_ARTICLES,
  },
  trade: {
    id: 'trade',
    name: 'Торгівля',
    note: 'Ціни, банк, доручення',
    picture: { kind: 'art', art: 'coin' },
    articles: TRADE_ARTICLES,
  },
  sea: {
    id: 'sea',
    name: 'Море й бій',
    note: 'Шторми, пірати, залпи',
    picture: { kind: 'art', art: 'serpent' },
    articles: SEA_ARTICLES,
  },
  games: {
    id: 'games',
    name: 'Ігри',
    note: 'За столом у таверні',
    picture: { kind: 'game', gameId: 'zara' },
    articles: GAME_ARTICLES,
  },
} as const satisfies Record<ChapterId, Chapter>

export const CHAPTER_LIST: readonly Chapter[] = CHAPTER_IDS.map((id) => CHAPTERS[id])

export const findArticle = ({ chapter, article }: ArticleRef): Article | undefined =>
  (CHAPTERS[chapter].articles as readonly Article[]).find(({ id }) => id === article)
