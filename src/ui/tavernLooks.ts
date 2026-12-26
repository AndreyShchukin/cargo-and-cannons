import type { PortId } from '../data/ports.ts'
import { PORT_GAME } from '../data/tavernGames.ts'

/** The tavern pictures are drawn on this stage, in pixels (the same size as the port scenes). */
export const TAVERN_WIDTH = 1112
export const TAVERN_HEIGHT = 552

/** The corners of the tavern hall a captain can walk up to. */
export type CornerId = 'tables' | 'board' | 'bar' | 'hire' | 'game' | 'enrique'

/** Where a corner can be clicked, in stage pixels; `tagX` puts its ribbon as a share of the box width. */
export type CornerSpot = {
  x: number
  y: number
  w: number
  h: number
  tagX: number
}

/**
 * Taken from the tavern boards in Claude Design (canvas page "Таверна"): every hall is laid out
 * alike, so one set of spots serves all ports. Later corners lie over earlier ones.
 */
export const CORNER_SPOTS = {
  tables: { x: 0, y: 250, w: 480, h: 302, tagX: 0.5 },
  board: { x: 276, y: 36, w: 210, h: 250, tagX: 0.5 },
  bar: { x: 500, y: 0, w: 452, h: 300, tagX: 0.5 },
  hire: { x: 730, y: 236, w: 382, h: 316, tagX: 0.66 },
  game: { x: 40, y: 260, w: 236, h: 292, tagX: 0.4 },
  enrique: { x: 486, y: 262, w: 236, h: 290, tagX: 0.5 },
} as const satisfies Record<CornerId, CornerSpot>

/** Where a game is played, the front table is its own corner and the crew sits at the back one. */
const BACK_TABLE: CornerSpot = { x: 276, y: 246, w: 144, h: 220, tagX: 0.54 }

/** The corners every tavern has. */
export const CORNER_IDS = ['tables', 'bar', 'board', 'hire'] as const satisfies readonly CornerId[]

/** The corners of this port's tavern, in reading order; don Enrique's table comes first while he waits. */
export const cornersIn = (portId: PortId, isEnriqueHere = false): readonly CornerId[] => [
  ...(isEnriqueHere ? (['enrique'] as const) : []),
  ...(PORT_GAME[portId] ? (['tables', 'game', 'bar', 'board', 'hire'] as const) : CORNER_IDS),
]

export const cornerSpot = (portId: PortId, corner: CornerId): CornerSpot =>
  corner === 'tables' && PORT_GAME[portId] ? BACK_TABLE : CORNER_SPOTS[corner]

export type TavernLook = {
  /** The house's own name, shown as the tavern's title. */
  name: string
  /** What the counter is called: a bar in Christian ports, a coffee hearth in Ottoman ones. */
  bar: string
  /** What the player stands foreign sailors, in the instrumental case ("вином"). */
  treat: string
  /** What the hall smells of, for the line under the picture. */
  smell: string
}

export const TAVERN_LOOKS = {
  lisbon: {
    name: 'Таверна «Три каравели»',
    bar: 'Шинквас',
    treat: 'вином',
    smell: 'вином, часником і рибою',
  },
  seville: {
    name: 'Таверна «Під Хіральдою»',
    bar: 'Шинквас',
    treat: 'вином',
    smell: 'вином, часником і рибою',
  },
  madeira: {
    name: 'Таверна «Цукрова бочка»',
    bar: 'Шинквас',
    treat: 'вином',
    smell: 'вином, часником і рибою',
  },
  genoa: {
    name: 'Остерія «Ліхтар»',
    bar: 'Шинквас',
    treat: 'вином',
    smell: 'вином, оливковою олією й морем',
  },
  venice: {
    name: 'Остерія «Золотий лев»',
    bar: 'Шинквас',
    treat: 'вином',
    smell: 'вином, оливковою олією й морем',
  },
  marseille: {
    name: 'Таверна «Синє вітрило»',
    bar: 'Шинквас',
    treat: 'вином',
    smell: 'вином, оливковою олією й морем',
  },
  london: {
    name: 'Корчма «Пелікан»',
    bar: 'Шинквас',
    treat: 'пивом',
    smell: 'елем, димом і смолою',
  },
  antwerp: {
    name: 'Таверна «Під шпилем»',
    bar: 'Шинквас',
    treat: 'пивом',
    smell: 'пивом, тютюном і воском',
  },
  amsterdam: {
    name: 'Таверна «Оселедець»',
    bar: 'Шинквас',
    treat: 'пивом',
    smell: 'пивом, тютюном і воском',
  },
  lubeck: {
    name: 'Пивниця «Ганзейський ког»',
    bar: 'Шинквас',
    treat: 'пивом',
    smell: 'пивом, смолою й копченим',
  },
  gdansk: {
    name: 'Пивниця «Під журавлем»',
    bar: 'Шинквас',
    treat: 'пивом',
    smell: 'пивом, смолою й копченим',
  },
  bergen: {
    name: 'Корчма «Тріска»',
    bar: 'Шинквас',
    treat: 'пивом',
    smell: 'пивом, тріскою й дьогтем',
  },
  istanbul: {
    name: 'Кав’ярня біля Галати',
    bar: 'Кавовий очаг',
    treat: 'кавою',
    smell: 'кавою, кардамоном і димом',
  },
  alexandria: {
    name: 'Кав’ярня на Фаросі',
    bar: 'Кавовий очаг',
    treat: 'кавою',
    smell: 'кавою, кардамоном і димом',
  },
  angra: {
    name: 'Таверна «Якір Терсейри»',
    bar: 'Шинквас',
    treat: 'вином',
    smell: 'вином, хлібом і смолою',
  },
  ribeiraGrande: {
    name: 'Таверна «Солона криниця»',
    bar: 'Шинквас',
    treat: 'грогом',
    smell: 'ромом, сіллю і козячим сиром',
  },
  elmina: {
    name: 'Зала факторії Сан-Жорже',
    bar: 'Стійка фактора',
    treat: 'пальмовим вином',
    smell: 'пальмовою олією, порохом і морем',
  },
  arkhangelsk: {
    name: 'Корчма «Двінська»',
    bar: 'Стійка',
    treat: 'медовухою',
    smell: 'медом, смолою і дьогтем',
  },
  havana: {
    name: 'Таверна «Морро»',
    bar: 'Шинквас',
    treat: 'ромом',
    smell: 'ромом, тютюном і смолою',
  },
  veracruz: {
    name: 'Пулькерія «Срібний мул»',
    bar: 'Шинквас',
    treat: 'шоколадом',
    smell: 'шоколадом, перцем і мулом',
  },
  cartagena: {
    name: 'Таверна «Біля мурів»',
    bar: 'Шинквас',
    treat: 'ромом',
    smell: 'ромом, смаженою рибою й порохом',
  },
  salvador: {
    name: 'Таверна «Цукрова бухта»',
    bar: 'Шинквас',
    treat: 'кашасою',
    smell: 'патокою, тютюном і морем',
  },
  recife: {
    name: 'Таверна «Рифи»',
    bar: 'Шинквас',
    treat: 'кашасою',
    smell: 'патокою, сіллю і водоростями',
  },
  mozambique: {
    name: 'Таверна «Острів»',
    bar: 'Шинквас',
    treat: 'вином',
    smell: 'вином, сухарями й мокрою парусиною',
  },
  mocha: {
    name: 'Кав’ярня «Біля мінарету»',
    bar: 'Кавовий очаг',
    treat: 'кавою',
    smell: 'свіжою кавою, ладаном і пилом',
  },
  hormuz: {
    name: 'Караван-сарай «Перлина»',
    bar: 'Стійка',
    treat: 'шербетом',
    smell: 'трояндовою водою, сіллю і кіньми',
  },
  surat: {
    name: 'Сарай «Біля Тапті»',
    bar: 'Стійка',
    treat: 'араком',
    smell: 'індиго, прянощами й річковим мулом',
  },
  goa: {
    name: 'Таверна «Золотий Гоа»',
    bar: 'Шинквас',
    treat: 'араком',
    smell: 'перцем, ладаном і смолою',
  },
  cochin: {
    name: 'Таверна «Перцевий двір»',
    bar: 'Шинквас',
    treat: 'пальмовим вином',
    smell: 'перцем, кокосом і морем',
  },
  colombo: {
    name: 'Таверна «Кориця»',
    bar: 'Шинквас',
    treat: 'араком',
    smell: 'корицею, кокосом і дощем',
  },
  malacca: {
    name: 'Таверна «Протока»',
    bar: 'Шинквас',
    treat: 'араком',
    smell: 'перцем, смолою і мангровим мулом',
  },
  bantam: {
    name: 'Заїзд «Перцевий базар»',
    bar: 'Стійка',
    treat: 'пальмовим вином',
    smell: 'перцем, бетелем і димом',
  },
  ambon: {
    name: 'Таверна «Гвоздика»',
    bar: 'Шинквас',
    treat: 'араком',
    smell: 'гвоздикою, мускатом і дощем',
  },
  macao: {
    name: 'Таверна «Чорний корабель»',
    bar: 'Шинквас',
    treat: 'рисовим вином',
    smell: 'чаєм, ладаном і смолою',
  },
  nagasaki: {
    name: 'Чайний дім «Біля затоки»',
    bar: 'Стійка',
    treat: 'саке',
    smell: 'саке, кедром і морем',
  },
  manila: {
    name: 'Таверна «Галеон»',
    bar: 'Шинквас',
    treat: 'пальмовим вином',
    smell: 'шовком, тютюном і мокрим деревом',
  },
  acapulco: {
    name: 'Таверна «Ярмарок»',
    bar: 'Шинквас',
    treat: 'какао',
    smell: 'какао, пилом і сріблом',
  },
} as const satisfies Record<PortId, TavernLook>

/** What each corner of the hall is called; only the counter changes from port to port. */
export const cornerLabels = (portId: PortId): Record<CornerId, string> => ({
  tables: 'Столи моряків',
  board: 'Доручення',
  bar: TAVERN_LOOKS[portId].bar,
  hire: 'Наймання',
  game: 'Гра',
  enrique: 'Дон Енріке',
})
