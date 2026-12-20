import type { GeoPoint } from '../../data/map.ts'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { CAPITALS, MAPPED_STATE_IDS, STATES, type Capital, type StateId } from '../../data/states.ts'
import { CARTOUCHE, COMPASSES, SCALE_BAR } from './decor.ts'
import { project, type MapPoint } from './projection.ts'

/**
 * Every piece of text on the map and where it goes. Placement is by hand;
 * `labelBoxes` gives the space each one takes so a test can prove that
 * nothing overlaps.
 */

export type LabelKind = 'port' | 'capital' | 'state' | 'sea' | 'mountain' | 'people'

export type MapLabel = {
  id: string
  kind: LabelKind
  lines: readonly string[]
  /** Anchor of the first line's baseline. */
  at: MapPoint
  anchor: 'start' | 'middle' | 'end'
  fontSize: number
  letterSpacing: number
  italic: boolean
  /** Degrees clockwise, around `at`. */
  rotate: number
}

/** Axis-aligned space a label (or a mark) occupies, in map units. */
export type Box = { id: string; left: number; top: number; right: number; bottom: number }

const LINE_HEIGHT = 1.15

const base = {
  anchor: 'middle',
  letterSpacing: 0,
  italic: false,
  rotate: 0,
} as const

// Ports

/** Which side of its marker a port's name sits on, clear of the coast. */
const PORT_LABEL_SIDE = {
  lisbon: 'right',
  antwerp: 'right',
  genoa: 'right',
  gdansk: 'right',
  madeira: 'right',
  alexandria: 'left',
  amsterdam: 'right',
  london: 'right',
  seville: 'right',
  venice: 'right',
  marseille: 'right',
  lubeck: 'right',
  bergen: 'right',
  istanbul: 'right',
  angra: 'right',
  ribeiraGrande: 'right',
  elmina: 'right',
  arkhangelsk: 'right',
  havana: 'right',
  veracruz: 'right',
  cartagena: 'right',
  salvador: 'right',
  recife: 'left',
  mozambique: 'right',
  mocha: 'left',
  hormuz: 'right',
  surat: 'right',
  goa: 'left',
  cochin: 'left',
  colombo: 'left',
  malacca: 'left',
  bantam: 'right',
  ambon: 'right',
  macao: 'left',
  nagasaki: 'right',
  manila: 'right',
  acapulco: 'right',
} as const satisfies Record<PortId, 'left' | 'right'>

/** Which side a port's name sits on, for the ship in harbour to turn its stern that way. */
export const portLabelSide = (portId: PortId): 'left' | 'right' => PORT_LABEL_SIDE[portId]

export const PORT_FONT_SIZE = 13

export const portLabel = (portId: PortId): MapLabel => {
  const { x, y } = project(PORT_POSITIONS[portId])
  const isLeft = PORT_LABEL_SIDE[portId] === 'left'
  return {
    ...base,
    id: `port-${portId}`,
    kind: 'port',
    lines: [PORTS[portId].name],
    at: { x: isLeft ? x - 10 : x + 10, y: y + 4 },
    anchor: isLeft ? 'end' : 'start',
    fontSize: PORT_FONT_SIZE,
  }
}

// Capitals

/** Capitals closer than this to a port, in map units, would crowd its mark and name. */
const CAPITAL_PORT_GAP = 24

/**
 * Capitals that are ports too (London, Venice, Istanbul), or sit right
 * beside one (The Hague by Amsterdam): the port's mark and name stand for them.
 */
export const isPortCity = ({ name, position }: Capital): boolean =>
  PORT_IDS.some((portId) => {
    if (PORTS[portId].name === name) return true
    const port = project(PORT_POSITIONS[portId])
    const capital = project(position)
    return Math.hypot(port.x - capital.x, port.y - capital.y) < CAPITAL_PORT_GAP
  })

/** Capitals drawn with their own small castle mark. */
export const INLAND_CAPITALS: readonly Capital[] = CAPITALS.filter(
  (capital) => !isPortCity(capital),
)

/** Capitals whose name would repeat the state's own label, or that would crowd a port. */
const NAMELESS_CAPITALS = new Set(['Венеція'])

export const capitalLabel = ({ name, position }: Capital): MapLabel | undefined => {
  if (NAMELESS_CAPITALS.has(name)) return undefined
  const { x, y } = project(position)
  return {
    ...base,
    id: `capital-${name}`,
    kind: 'capital',
    lines: [name],
    at: { x: x + 5, y: y + 3 },
    anchor: 'start',
    fontSize: 8,
    italic: true,
  }
}

// States

type StateStyle = { lines: readonly string[]; fontSize: number; armsSize: number }

const large = (name: string): StateStyle => ({ lines: [name], fontSize: 8.5, armsSize: 15 })
const small = (...lines: string[]): StateStyle => ({ lines, fontSize: 6, armsSize: 10 })

/**
 * How each state's name is set. Small states get a small two-line name;
 * Genoa and the Dutch Republic show only their arms: Genoa's and Amsterdam's
 * port names stand beside them, with no room for a state's name too.
 */
const STATE_STYLE = {
  spain: large('ІСПАНІЯ'),
  france: large('ФРАНЦІЯ'),
  england: large('АНГЛІЯ'),
  scotland: large('ШОТЛАНДІЯ'),
  empire: { lines: ['СВЯЩЕННА РИМСЬКА', 'ІМПЕРІЯ'], fontSize: 8.5, armsSize: 15 },
  spanishNetherlands: small('ІСПАНСЬКІ', 'НІДЕРЛАНДИ'),
  dutchRepublic: { lines: [], fontSize: 6, armsSize: 10 },
  poland: large('РІЧ ПОСПОЛИТА'),
  ottoman: large('ОСМАНСЬКА ІМПЕРІЯ'),
  venice: small('ВЕНЕЦІЯ'),
  papalStates: small('ПАПСЬКА', 'ДЕРЖАВА'),
  genoa: { lines: [], fontSize: 6, armsSize: 10 },
  denmark: large('ДАНІЯ'),
  sweden: large('ШВЕЦІЯ'),
  morocco: large('МАРОККО'),
  muscovy: large('МОСКОВІЯ'),
  safavid: large('ПЕРСІЯ'),
  mughal: { lines: ['ІМПЕРІЯ', 'ВЕЛИКИХ МОГОЛІВ'], fontSize: 8.5, armsSize: 15 },
  nogai: small('НОГАЙСЬКА', 'ОРДА'),
  kazakh: large('КАЗАХСЬКЕ ХАНСТВО'),
  khiva: small('ХІВА'),
  bukhara: small('БУХАРА'),
  ahmadnagar: small('АХМАДНАГАР'),
  golconda: small('ГОЛКОНДА'),
  bijapur: small('БІДЖАПУР'),
  vijayanagara: small('ВІДЖАЯНАГАРА'),
  kandy: small('КАНДІ'),
  tibet: large('ТИБЕТ'),
  yarkent: small('ЯРКЕНД'),
  mongols: large('МОНГОЛИ'),
  ming: large('ІМПЕРІЯ МІН'),
  joseon: small('ЧОСОН'),
  japan: large('ЯПОНІЯ'),
  daiViet: small('ДАЙВ’ЄТ'),
  lanXang: small('ЛАНСАНГ'),
  cambodia: small('КАМБОДЖА'),
  ayutthaya: small('АЮТТХАЯ'),
  toungoo: small('ТАУНГУ'),
  aceh: small('АЧЕХ'),
  johor: small('ДЖОХОР'),
  banten: small('БАНТАМ'),
  mataram: small('МАТАРАМ'),
  brunei: small('БРУНЕЙ'),
  maguindanao: small('МАГІНДАНАО'),
  ternate: small('ТЕРНАТЕ'),
  ethiopia: large('ЕФІОПІЯ'),
  funj: small('СЕННАР'),
  ajuran: small('АДЖУРАН'),
  bornu: small('БОРНУ'),
  mali: small('МАЛІ'),
  oyo: small('ОЙО'),
  benin: small('БЕНІН'),
  kongo: small('КОНГО'),
  ndongo: small('НДОНГО'),
  mutapa: small('МОНОМОТАПА'),
} as const satisfies Record<StateId, StateStyle>

export type StateMark = { stateId: StateId; arms: MapPoint; armsSize: number; label: MapLabel }

export const stateMark = (stateId: StateId): StateMark => {
  const { x, y } = project(STATES[stateId].labelAt)
  const { lines, fontSize, armsSize } = STATE_STYLE[stateId]
  return {
    stateId,
    arms: { x, y: y - armsSize / 2 - 1 },
    armsSize,
    label: {
      ...base,
      id: `state-${stateId}`,
      kind: 'state',
      lines,
      at: { x, y: y + fontSize * 1.1 },
      fontSize,
      letterSpacing: fontSize * 0.18,
    },
  }
}

// Seas and mountains

const nature = (
  kind: 'sea' | 'mountain' | 'people',
  id: string,
  position: GeoPoint,
  lines: readonly string[],
  fontSize: number,
  rotate = 0,
): MapLabel => ({
  ...base,
  id: `${kind}-${id}`,
  kind,
  lines,
  at: project(position),
  fontSize,
  italic: kind !== 'mountain',
  letterSpacing: kind === 'mountain' ? fontSize * 0.45 : fontSize * 0.08,
  rotate,
})

const at = (lat: number, lon: number): GeoPoint => ({ lat, lon })

/**
 * Lands of a crown known by their own names: the Iberian crowns' realms
 * overseas, set in the state's style without arms.
 */
const region = (
  id: string,
  position: GeoPoint,
  lines: readonly string[],
  fontSize: number,
): MapLabel => ({
  ...base,
  id: `region-${id}`,
  kind: 'state',
  lines,
  at: project(position),
  fontSize,
  letterSpacing: fontSize * 0.18,
})

/** The great states named from far out, set large; small ones would be unreadable there. */
export const WORLD_STATE_LABELS: readonly MapLabel[] = [
  region('world-ottoman', at(38.4, 35.5), ['ОСМАНСЬКА', 'ІМПЕРІЯ'], 23),
  region('world-persia', at(32.2, 55), ['ПЕРСІЯ'], 27),
  region('world-mughal', at(25.8, 77.2), ['ВЕЛИКІ', 'МОГОЛИ'], 24),
  region('world-ming', at(31, 110), ['КИТАЙ'], 35),
  region('world-mongols', at(47, 103), ['МОНГОЛИ'], 27),
  region('world-kazakh', at(48.2, 70), ['КАЗАХИ'], 27),
  region('world-morocco', at(26.5, -7.5), ['МАРОККО'], 24),
  region('world-ethiopia', at(10.5, 38.2), ['ЕФІОПІЯ'], 19),
  region('world-spain', at(40.2, -4), ['ІСПАНІЯ'], 19),
  region('world-newSpain', at(22.5, -101), ['НОВА', 'ІСПАНІЯ'], 27),
  region('world-newGranada', at(5, -73), ['НОВА', 'ГРАНАДА'], 22),
  region('world-peru', at(-13.5, -71.5), ['ПЕРУ'], 30),
  region('world-brazil', at(-12, -46), ['БРАЗИЛІЯ'], 24),
  nature('mountain', 'world-siberia', at(62, 105), ['СИБІР'], 35),
  nature('mountain', 'world-sahara', at(21.5, 6), ['САХАРА'], 30),
  nature('people', 'world-australia', at(-24, 134), ['Невідома', 'Південна земля'], 30),
]

/** Overseas realms named up close. */
const REGION_LABELS: readonly MapLabel[] = [
  region('newSpain', at(23.5, -102), ['НОВА ІСПАНІЯ'], 8.5),
  region('newGranada', at(5, -73.5), ['НОВА ГРАНАДА'], 8.5),
  region('peru', at(-12.5, -74), ['ПЕРУ'], 8.5),
  region('chile', at(-30, -70.6), ['ЧИЛІ'], 6),
  region('plata', at(-31, -59.8), ['ЛА-ПЛАТА'], 6),
  region('brazil', at(-10.4, -43.6), ['БРАЗИЛІЯ'], 6),
  region('philippines', at(16.6, 121.4), ['ФІЛІППІНИ'], 6),
  region('mozambique', at(-15.3, 38.7), ['МОЗАМБІК'], 6),
  region('angola', at(-9.6, 13.7), ['АНГОЛА'], 6),
]

/** Peoples living with no state the chart can draw, named small as old maps did. */
const PEOPLE_LABELS: readonly MapLabel[] = [
  nature('people', 'iroquois', at(43.2, -76.2), ['ірокези'], 7),
  nature('people', 'hurons', at(46, -81), ['гурони'], 7),
  nature('people', 'algonquins', at(48.5, -71.5), ['алгонкіни'], 7),
  nature('people', 'powhatan', at(37.3, -78.5), ['поугатан'], 7),
  nature('people', 'apache', at(32.5, -101.5), ['апачі'], 7),
  nature('people', 'inuit', at(64, -96), ['інуїти'], 8),
  nature('people', 'caribs', at(14.2, -59.8), ['кариби'], 6.5),
  nature('people', 'tupi', at(-8.5, -50), ['тупі'], 8),
  nature('people', 'guarani', at(-22.8, -52.5), ['гуарані'], 7),
  nature('people', 'mapuche', at(-40.5, -71.5), ['мапуче'], 7),
  nature('people', 'tehuelche', at(-47, -69), ['теуельче'], 7),
  nature('people', 'khoikhoi', at(-30, 20.5), ['койкоїн'], 7),
  nature('people', 'oromo', at(5.6, 39.8), ['оромо'], 7),
  nature('people', 'tuareg', at(19, 9), ['туареги'], 7),
  nature('people', 'hausa', at(12, 7.8), ['хауса'], 6.5),
  nature('people', 'luba', at(-7.5, 25.5), ['луба'], 7),
  nature('people', 'malagasy', at(-19.5, 46.6), ['мальгаші'], 6.5),
  nature('people', 'bedouin', at(23, 46), ['бедуїни'], 7),
  nature('people', 'circassians', at(44.7, 41.2), ['черкеси'], 7),
  nature('people', 'kumyks', at(43.7, 46.4), ['кумики'], 7),
  nature('people', 'oirats', at(46.5, 85), ['ойрати'], 7),
  nature('people', 'evenks', at(61, 106), ['евенки'], 8),
  nature('people', 'yakuts', at(63, 126), ['якути'], 8),
  nature('people', 'chukchi', at(66, 168), ['чукчі'], 8),
  nature('people', 'ainu', at(43.6, 143), ['айни'], 6.5),
  nature('people', 'formosa', at(23.6, 121), ['Формоза'], 6),
  nature('people', 'papua', at(-5.5, 142.5), ['папуаси'], 7),
  nature('people', 'australia', at(-24, 134), ['Невідома', 'Південна земля'], 13),
]

export const NATURE_LABELS: readonly MapLabel[] = [
  nature('sea', 'atlantic', at(46.2, -14.6), ['Атлантичний', 'океан'], 13),
  nature('sea', 'north', at(56.3, 3.0), ['Північне', 'море'], 10),
  nature('sea', 'baltic', at(55.85, 19.4), ['Балтійське море'], 7.5),
  nature('sea', 'biscay', at(45.6, -5.2), ['Біскайська', 'затока'], 8.5),
  nature('sea', 'mediterranean', at(34.2, 18.6), ['Середземне море'], 12),
  nature('sea', 'tyrrhenian', at(40.1, 12.2), ['Тірренське', 'море'], 7.5),
  nature('sea', 'adriatic', at(43.3, 15.6), ['Адріатичне море'], 6.5, 42),
  nature('sea', 'ionian', at(37.8, 18.6), ['Іонічне', 'море'], 7.5),
  nature('sea', 'aegean', at(39.1, 25.0), ['Егейське', 'море'], 7),
  nature('sea', 'alboran', at(37.6, 2.2), ['Іспанське море'], 7),
  nature('sea', 'black', at(43.2, 34.6), ['Чорне море'], 10),
  nature('sea', 'norwegian', at(64.4, 1.0), ['Норвезьке', 'море'], 10),
  nature('sea', 'bothnia', at(62.4, 19.8), ['Ботнічна', 'затока'], 6.5),
  nature('sea', 'red', at(26.3, 35.3), ['Червоне море'], 6.5, 58),
  nature('mountain', 'alps', at(46.95, 8.4), ['АЛЬПИ'], 7),
  nature('mountain', 'pyrenees', at(42.45, 0.6), ['ПІРЕНЕЇ'], 6),
  nature('mountain', 'apennines', at(40.6, 15.9), ['АПЕННІНИ'], 6, 40),
  nature('mountain', 'carpathians', at(48.3, 24.3), ['КАРПАТИ'], 7, 18),
  nature('mountain', 'atlas', at(33.6, 1.2), ['АТЛАС'], 7),
  nature('mountain', 'caucasus', at(43.3, 43.2), ['КАВКАЗ'], 7, -22),
  // beyond Europe
  nature('sea', 'atlanticWest', at(33, -48), ['Атлантичний', 'океан'], 13),
  nature('sea', 'atlanticSouth', at(-22, -16), ['Атлантичний', 'океан'], 13),
  nature('sea', 'sargasso', at(27, -64), ['Саргасове', 'море'], 8.5),
  nature('sea', 'caribbean', at(14.5, -75), ['Карибське море'], 10),
  nature('sea', 'mexico', at(25.2, -90), ['Мексиканська', 'затока'], 9),
  nature('sea', 'labrador', at(58.5, -53), ['Лабрадорське', 'море'], 8.5),
  nature('sea', 'guinea', at(1.5, 2), ['Гвінейська затока'], 9),
  nature('sea', 'pacificNorth', at(22, -140), ['Тихий', 'океан'], 14),
  nature('sea', 'pacificSouth', at(-28, -112), ['Тихий', 'океан'], 14),
  nature('sea', 'pacificWest', at(8, 165), ['Тихий', 'океан'], 14),
  nature('sea', 'indian', at(-20, 76), ['Індійський', 'океан'], 14),
  nature('sea', 'arabian', at(14.5, 63), ['Аравійське', 'море'], 10),
  nature('sea', 'bengal', at(15, 88.5), ['Бенгальська', 'затока'], 9),
  nature('sea', 'persian', at(27.2, 51.4), ['Перська', 'затока'], 6, -35),
  nature('sea', 'caspian', at(42.6, 50.8), ['Каспійське', 'море'], 6.5),
  nature('sea', 'mozambique', at(-19.5, 40.6), ['Мозамбіцька', 'протока'], 6.5),
  nature('sea', 'southChina', at(13.5, 114), ['Південно-', 'китайське море'], 8.5),
  nature('sea', 'eastChina', at(29, 125.5), ['Східно-', 'китайське море'], 7),
  nature('sea', 'philippine', at(20, 133), ['Філіппінське', 'море'], 8.5),
  nature('sea', 'japan', at(40.5, 135), ['Японське', 'море'], 8),
  nature('sea', 'okhotsk', at(54, 149.5), ['Охотське', 'море'], 9),
  nature('sea', 'java', at(-5, 111), ['Яванське море'], 7),
  nature('sea', 'white', at(65.6, 38.6), ['Біле', 'море'], 6),
  nature('mountain', 'andes', at(-21, -66.5), ['АНДИ'], 8, 78),
  nature('mountain', 'himalaya', at(29.6, 84), ['ГІМАЛАЇ'], 8, -18),
  nature('mountain', 'urals', at(59, 59.3), ['УРАЛ'], 8, 90),
  nature('mountain', 'sahara', at(23, 10), ['САХАРА'], 10),
]

/**
 * Names for the whole world seen from far out, set large: the oceans, the
 * great seas and the lines of the sphere. Port, state and small sea names
 * would be too small to read there and are hidden.
 */
export const WORLD_LABELS: readonly MapLabel[] = [
  nature('sea', 'world-atlantic', at(30, -42), ['Атлантичний', 'океан'], 50),
  nature('sea', 'world-atlanticSouth', at(-26, -20), ['Атлантичний', 'океан'], 46),
  nature('sea', 'world-pacific', at(16, -145), ['Тихий', 'океан'], 60),
  nature('sea', 'world-pacificSouth', at(-24, -112), ['Тихий', 'океан'], 52),
  nature('sea', 'world-indian', at(-18, 76), ['Індійський', 'океан'], 50),
  nature('sea', 'world-mediterranean', at(34, 17.5), ['Середземне море'], 26),
  nature('sea', 'world-caribbean', at(14.5, -76), ['Карибське', 'море'], 30),
  nature('sea', 'world-arabian', at(13.5, 63), ['Аравійське', 'море'], 30),
  nature('sea', 'world-southChina', at(13, 114), ['Південно-', 'китайське', 'море'], 26),
  nature('sea', 'world-okhotsk', at(54, 150), ['Охотське', 'море'], 28),
  nature('sea', 'world-guinea', at(0.8, 0), ['Гвінейська', 'затока'], 26),
  nature('sea', 'equator', at(0.8, -160), ['Екватор'], 30),
  nature('sea', 'cancer', at(24.2, -122), ['Тропік Рака'], 26),
  nature('sea', 'capricorn', at(-22.4, -152), ['Тропік Козерога'], 26),
]

// Everything together

export const allLabels = (): MapLabel[] => [
  ...PORT_IDS.map(portLabel),
  ...INLAND_CAPITALS.flatMap((capital) => capitalLabel(capital) ?? []),
  ...MAPPED_STATE_IDS.map((stateId) => stateMark(stateId).label).filter((label) => label.lines.length > 0),
  ...NATURE_LABELS,
  ...REGION_LABELS,
  ...PEOPLE_LABELS,
]

/** Overseas realms and peoples, drawn up close. */
export const LAND_LABELS: readonly MapLabel[] = [...REGION_LABELS, ...PEOPLE_LABELS]

/** Rough glyph widths in ems for the serif map face: capitals are wide, spaces narrow. */
const glyphWidth = (char: string): number => {
  if (char === ' ') return 0.3
  if (char !== char.toLowerCase()) return 0.74
  return 0.55
}

export const textWidth = (text: string, fontSize: number, letterSpacing: number): number =>
  [...text].reduce((sum, char) => sum + glyphWidth(char) * fontSize, 0) +
  letterSpacing * Math.max(0, text.length - 1)

/** The box a label covers, including rotation (as the box around the turned text). */
export const labelBox = (label: MapLabel): Box => {
  const width = Math.max(
    ...label.lines.map((line) => textWidth(line, label.fontSize, label.letterSpacing)),
  )
  const left = label.anchor === 'start' ? 0 : label.anchor === 'end' ? -width : -width / 2
  const top = -label.fontSize * 0.8
  const bottom = label.fontSize * (0.25 + LINE_HEIGHT * (label.lines.length - 1))
  const corners = [
    { x: left, y: top },
    { x: left + width, y: top },
    { x: left, y: bottom },
    { x: left + width, y: bottom },
  ].map(({ x, y }) => {
    const angle = (label.rotate * Math.PI) / 180
    return {
      x: label.at.x + x * Math.cos(angle) - y * Math.sin(angle),
      y: label.at.y + x * Math.sin(angle) + y * Math.cos(angle),
    }
  })
  return {
    id: label.id,
    left: Math.min(...corners.map((c) => c.x)),
    right: Math.max(...corners.map((c) => c.x)),
    top: Math.min(...corners.map((c) => c.y)),
    bottom: Math.max(...corners.map((c) => c.y)),
  }
}

const markBox = (id: string, { x, y }: MapPoint, radius: number): Box => ({
  id,
  left: x - radius,
  right: x + radius,
  top: y - radius,
  bottom: y + radius,
})

/** The compass rose (with its point letters), scale bar and title panel. */
const decorBoxes = (): Box[] => [
  ...COMPASSES.map(({ centre, radius }, i) => markBox(`decor-compass-${i}`, centre, radius + 10)),
  {
    id: 'decor-scale',
    left: SCALE_BAR.origin.x - 4,
    right: SCALE_BAR.origin.x + SCALE_BAR.length + 4,
    top: SCALE_BAR.origin.y - 8,
    bottom: SCALE_BAR.origin.y + 13,
  },
  {
    id: 'decor-cartouche',
    left: CARTOUCHE.centre.x - CARTOUCHE.width / 2,
    right: CARTOUCHE.centre.x + CARTOUCHE.width / 2,
    top: CARTOUCHE.centre.y - CARTOUCHE.height / 2,
    bottom: CARTOUCHE.centre.y + CARTOUCHE.height / 2,
  },
]

/** Every label, coat of arms, port and capital mark and ornament, as boxes. */
export const labelBoxes = (): Box[] => [
  ...decorBoxes(),
  ...allLabels().map(labelBox),
  ...MAPPED_STATE_IDS.map((stateId) => {
    const { arms, armsSize } = stateMark(stateId)
    return markBox(`arms-${stateId}`, arms, armsSize / 2)
  }),
  ...PORT_IDS.map((portId) => markBox(`port-mark-${portId}`, project(PORT_POSITIONS[portId]), 6)),
  ...INLAND_CAPITALS.map((capital) =>
    markBox(`capital-mark-${capital.name}`, project(capital.position), 3.5),
  ),
]

/** Everything on the chart seen from far out, as boxes. */
export const worldLabelBoxes = (): Box[] => [
  ...decorBoxes(),
  ...WORLD_LABELS.map(labelBox),
  ...WORLD_STATE_LABELS.map(labelBox),
]

/** Line `index` of a label: its baseline offset from the first line. */
export const lineOffset = (label: MapLabel, index: number): number =>
  label.fontSize * LINE_HEIGHT * index
