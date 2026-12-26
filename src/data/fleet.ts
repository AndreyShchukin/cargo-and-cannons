import type { GoodId } from './goods.ts'
import type { GeoPoint } from './map.ts'
import type { PortId } from './ports.ts'
import type { RegionId } from './regions.ts'
import type { ShipTypeId } from './ships.ts'
import type { StateId } from './states.ts'

/** Who sails the other ships on the map. */
export type NpcKind = 'trader' | 'pirate' | 'navy'

/** Waters a pirate or a warship keeps to: a circle round a point at sea. */
export type Station = {
  centre: GeoPoint
  /** Nautical miles from the centre. */
  radius: number
}

/**
 * One sailing of a ship that keeps a timetable: on this day of every year she
 * leaves for `to`, with a hold full of `cargo` when it is set.
 */
export type ScheduledLeg = { to: PortId; sailsOn: number; cargo?: GoodId }

type NpcBase = {
  /** «флейт «Свята Анна»»: the kind of ship and her name, as a sailor would say it. */
  name: string
  /** Nautical miles per day. */
  speed: number
  /** Her build, from the shipyards' catalogue: how she looks on the map. */
  type: ShipTypeId
  /**
   * A ship of a fleet that keeps a yearly timetable instead of trading or
   * cruising at will: she lies in port until the day of her next sailing.
   */
  schedule?: readonly ScheduledLeg[]
  /** Her place in the fleet's line: how many miles she sails behind the leader. */
  astern?: number
}

/** Merchants sail from port to port and rest a few days in each. */
export type TraderSpec = NpcBase & {
  kind: 'trader'
  homePort: PortId
  /**
   * The regions whose ports she trades with; Europe alone when unset. A ship
   * that is no ocean-goer keeps to Europe whatever this says.
   */
  waters?: readonly RegionId[]
}

/** Pirates and warships cruise their station and never enter a port. */
export type CruiserSpec = NpcBase & {
  kind: 'pirate' | 'navy'
  /** «корсари з Алжиру», «армада Іспанії»: who sails her. */
  crew: string
  station: Station
  /** Stops and searches a captain carrying goods bought from smugglers. */
  inspects?: true
  /** A captain known in every port: his name, and the level he commands at. */
  captain?: { name: string; level: number }
}

export type NpcSpec = TraderSpec | CruiserSpec

/**
 * A ship sailing in company with a warship or a pirate: she never shows on
 * the map on her own, only joins the fight beside her leader.
 */
export type Escort = {
  /** «пінас «Ластівка»»: the kind of ship and her name. */
  name: string
  type: ShipTypeId
  cannons: number
  crew: number
  /** Nautical miles per day. */
  speed: number
}

/** Days in the game's year, for fleets that keep a yearly timetable. */
export const YEAR_DAYS = 365

/**
 * The silver fleet: it gathers at Havana and sails for Seville in late spring
 * with the year's silver, then comes back out in the summer with wine and cloth.
 */
export const TREASURE_FLEET: readonly ScheduledLeg[] = [
  { to: 'seville', sailsOn: 60, cargo: 'silver' },
  { to: 'havana', sailsOn: 170 },
]

/**
 * The Carreira da Índia: the king's carracks leave Lisbon in early spring,
 * round the Cape with the summer and reach Goa in the autumn, then sail home
 * with pepper after the new year.
 */
export const INDIA_FLEET: readonly ScheduledLeg[] = [
  { to: 'goa', sailsOn: 70 },
  { to: 'lisbon', sailsOn: 330, cargo: 'spices' },
]

/**
 * The Manila galleon: she leaves Manila in high summer with China's silk,
 * runs north-east before the westerlies and makes Acapulco by midwinter, then
 * sails back with Mexican silver in the spring.
 */
export const MANILA_GALLEON: readonly ScheduledLeg[] = [
  { to: 'manila', sailsOn: 80, cargo: 'silver' },
  { to: 'acapulco', sailsOn: 190, cargo: 'silk' },
]

/**
 * The Black Ship of Macao: the great carrack of the Japan voyage takes silk
 * to Nagasaki with the summer monsoon and comes back with silver in the autumn.
 */
export const BLACK_SHIP: readonly ScheduledLeg[] = [
  { to: 'nagasaki', sailsOn: 160, cargo: 'silk' },
  { to: 'macao', sailsOn: 290, cargo: 'silver' },
]

/** New ships join at the end, so an old seed still sails its old ships the same way. */
export const NPC_IDS = [
  'anna',
  'stella',
  'fortuna',
  'pelican',
  'santa-cruz',
  'san-giorgio',
  'witte-valk',
  'mayflower',
  'san-lucar',
  'leone',
  'bonne-esperance',
  'adler',
  'nordstjernen',
  'bereket',
  'sao-jorge',
  'boa-viagem',
  'madre-de-deus',
  'rosario',
  'santa-clara',
  'san-pedro',
  'conceicao',
  'san-felipe',
  'santo-tomas',
  'buen-jesus',
  'sale-rover',
  'algiers-corsair',
  'dunkirker',
  'sea-hawk',
  'maltese-corsair',
  'malice-scourge',
  'roebuck',
  'la-sirene',
  'dragon',
  'armada',
  'genoa-galley',
  'ottoman-squadron',
  'royal-navy',
  'dutch-squadron',
  'venetian-galley',
  'portuguese-squadron',
  'indies-guard',
  'flota-capitana',
  'rahimi',
  'fath',
  'salama',
  'santiago',
  'santo-antonio',
  'sao-simao',
  'kunjali',
  'malabar-hawk',
  'goa-armada',
  'jin-he',
  'shun-feng',
  'suetsugu-maru',
  'kedah',
  'graca',
  'espiritu-santo',
  'san-geronimo',
  'wokou',
  'moro-raider',
  'manila-squadron',
] as const

/** Kruk's two ships from the story of the island: met only near it, never part of the world's fleet. */
export const RAIDER_IDS = ['widows-lot', 'wet-nail'] as const

/** The king's squadron sent to the free city; it too sails only in the story. */
export const SQUADRON_IDS = ['kings-flagship', 'kings-second', 'kings-third'] as const

export type SquadronId = (typeof SQUADRON_IDS)[number]

/** Whether this is one of the king's ships from the night of the bell. */
export const isSquadronShip = (id: NpcId): id is SquadronId =>
  SQUADRON_IDS.some((each) => each === id)

export type NpcId = (typeof NPC_IDS)[number] | (typeof RAIDER_IDS)[number] | SquadronId

/**
 * The world's other ships. Stations are real haunts around 1600: the Salé
 * rovers off Morocco, the Barbary corsairs off Algiers, the Dunkirk
 * privateers in the Channel, English privateers off the Western Approaches,
 * the Knights of Malta raiding Ottoman shipping in the Aegean; navies guard
 * the waters of their own ports. Out in the Atlantic the Portuguese carried
 * Guinea gold from Elmina and island salt and grain, while English privateers
 * lay in wait off the Azores for the ships coming home (the «Roebuck» took
 * the great carrack «Madre de Deus» there in 1592) and a Portuguese squadron
 * cruised the islands to bring the fleets in. In the Caribbean Spanish ships
 * carried silver, cochineal and cocoa between the Main and Havana, French
 * corsairs haunted Hispaniola and English privateers the Spanish Main, a
 * Spanish squadron guarded the Indies, and once a year the silver fleet sailed
 * from Havana to Seville under the guns of its capitana. In the Indian Ocean
 * Gujarati ghurabs carried Surat's cloth and Arab dhows Mocha's coffee and
 * Hormuz's horses and salt, the carracks of the Carreira da Índia came out
 * from Lisbon once a year, Kunjali Marakkar's Malabar corsairs raided the
 * Portuguese coast, and the armada of Goa searched every ship for a pass.
 * In the Far East Fujian junks brought silk to Manila and Bantam, Japanese
 * red-seal ships sailed out of Nagasaki, the Black Ship ran yearly from
 * Macao to Japan, the Manila galleons crossed the Pacific, wokou raided the
 * China coast, Moro raiders the Visayas, and Manila kept its own squadron.
 */
export const NPCS = {
  anna: {
    kind: 'trader',
    type: 'fluyt',
    name: 'флейт «Свята Анна»',
    speed: 75,
    homePort: 'antwerp',
  },
  stella: {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Морська зірка»',
    speed: 90,
    homePort: 'lisbon',
    waters: ['europe', 'atlantic'],
  },
  fortuna: { kind: 'trader', type: 'nava', name: 'нава «Фортуна»', speed: 80, homePort: 'genoa' },
  pelican: {
    kind: 'trader',
    type: 'fluyt',
    name: 'флейт «Пелікан»',
    speed: 75,
    homePort: 'gdansk',
  },
  'santa-cruz': {
    kind: 'trader',
    type: 'carrack',
    name: 'каракка «Санта-Крус»',
    speed: 70,
    homePort: 'madeira',
    waters: ['europe', 'atlantic'],
  },
  'san-giorgio': {
    kind: 'trader',
    type: 'nava',
    name: 'нава «Сан-Джорджо»',
    speed: 85,
    homePort: 'alexandria',
  },
  'witte-valk': {
    kind: 'trader',
    type: 'fluyt',
    name: 'флейт «Білий Сокіл»',
    speed: 80,
    homePort: 'amsterdam',
  },
  mayflower: {
    kind: 'trader',
    type: 'pinnace',
    name: 'пінаса «Квітка травня»',
    speed: 85,
    homePort: 'london',
  },
  'san-lucar': {
    kind: 'trader',
    type: 'galleon',
    name: 'галеон «Сан-Лукар»',
    speed: 70,
    homePort: 'seville',
    waters: ['europe', 'atlantic'],
  },
  leone: {
    kind: 'trader',
    type: 'nava',
    name: 'нава «Лев Святого Марка»',
    speed: 80,
    homePort: 'venice',
  },
  'bonne-esperance': {
    kind: 'trader',
    type: 'nava',
    name: 'нава «Добра Надія»',
    speed: 80,
    homePort: 'marseille',
  },
  adler: {
    kind: 'trader',
    type: 'hulk',
    name: 'гульк «Орел Любека»',
    speed: 65,
    homePort: 'lubeck',
  },
  nordstjernen: {
    kind: 'trader',
    type: 'hoy',
    name: 'гой «Північна Зоря»',
    speed: 75,
    homePort: 'bergen',
  },
  bereket: {
    kind: 'trader',
    type: 'xebec',
    name: 'шебека «Берекет»',
    speed: 90,
    homePort: 'istanbul',
  },
  'sao-jorge': {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Сан-Жорже»',
    speed: 90,
    homePort: 'elmina',
    waters: ['atlantic', 'europe'],
  },
  'boa-viagem': {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Боа-Віажень»',
    speed: 90,
    homePort: 'ribeiraGrande',
    waters: ['atlantic'],
  },
  'madre-de-deus': {
    kind: 'trader',
    type: 'carrack',
    name: 'каракка «Мадре-де-Деуш»',
    speed: 70,
    homePort: 'angra',
    waters: ['atlantic', 'europe'],
  },
  rosario: {
    kind: 'trader',
    type: 'nava',
    name: 'нава «Нуестра-Сеньйора-дель-Росаріо»',
    speed: 75,
    homePort: 'veracruz',
    waters: ['newWorld'],
  },
  'santa-clara': {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Санта-Клара»',
    speed: 90,
    homePort: 'cartagena',
    waters: ['newWorld'],
  },
  'san-pedro': {
    kind: 'trader',
    type: 'galizabra',
    name: 'галісабра «Сан-Педро»',
    speed: 95,
    homePort: 'havana',
    waters: ['newWorld', 'europe'],
  },
  conceicao: {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Консейсан»',
    speed: 90,
    homePort: 'salvador',
    waters: ['newWorld', 'europe'],
  },
  'san-felipe': {
    kind: 'trader',
    type: 'galleon',
    name: 'галеон «Сан-Феліпе»',
    speed: 70,
    homePort: 'havana',
    schedule: TREASURE_FLEET,
    astern: 20,
  },
  'santo-tomas': {
    kind: 'trader',
    type: 'galleon',
    name: 'галеон «Санто-Томас»',
    speed: 70,
    homePort: 'havana',
    schedule: TREASURE_FLEET,
    astern: 40,
  },
  'buen-jesus': {
    kind: 'trader',
    type: 'galleon',
    name: 'галеон «Буен-Хесус»',
    speed: 70,
    homePort: 'havana',
    schedule: TREASURE_FLEET,
    astern: 60,
  },
  rahimi: {
    kind: 'trader',
    type: 'ghurab',
    name: 'гураб «Рахімі»',
    speed: 80,
    homePort: 'surat',
    waters: ['indian'],
  },
  fath: {
    kind: 'trader',
    type: 'dhow',
    name: 'дау «Фатх»',
    speed: 95,
    homePort: 'mocha',
    waters: ['indian'],
  },
  salama: {
    kind: 'trader',
    type: 'dhow',
    name: 'дау «Салама»',
    speed: 95,
    homePort: 'hormuz',
    waters: ['indian'],
  },
  santiago: {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Сантьягу»',
    speed: 90,
    homePort: 'cochin',
    waters: ['indian'],
  },
  'santo-antonio': {
    kind: 'trader',
    type: 'carrack',
    name: 'каракка «Санту-Антоніу»',
    speed: 65,
    homePort: 'lisbon',
    schedule: INDIA_FLEET,
    astern: 0,
  },
  'sao-simao': {
    kind: 'trader',
    type: 'carrack',
    name: 'каракка «Сан-Сімау»',
    speed: 65,
    homePort: 'lisbon',
    schedule: INDIA_FLEET,
    astern: 25,
  },
  'sale-rover': {
    kind: 'pirate',
    type: 'xebec',
    name: 'шебека «Морський вовк»',
    crew: 'корсари з Сале',
    speed: 105,
    station: { centre: { lat: 35.2, lon: -10.5 }, radius: 330 },
    captain: { name: 'Ян Янсзон, Мурат-реїс', level: 32 },
  },
  'algiers-corsair': {
    kind: 'pirate',
    type: 'xebec',
    name: 'шебека «Чорна чайка»',
    crew: 'корсари з Алжиру',
    speed: 105,
    station: { centre: { lat: 37.8, lon: 4 }, radius: 280 },
    captain: { name: 'Сімон Дансекер', level: 30 },
  },
  dunkirker: {
    kind: 'pirate',
    type: 'frigate',
    name: 'фрегат «Чорний пес»',
    crew: 'дюнкеркські капери',
    speed: 100,
    station: { centre: { lat: 50.4, lon: 0.2 }, radius: 170 },
    captain: { name: 'Ян Якобсен', level: 28 },
  },
  'sea-hawk': {
    kind: 'pirate',
    type: 'pinnace',
    name: 'пінаса «Морський яструб»',
    crew: 'англійські капери',
    speed: 100,
    station: { centre: { lat: 48.8, lon: -6.5 }, radius: 220 },
    captain: { name: 'Пітер Істон', level: 26 },
  },
  'maltese-corsair': {
    kind: 'pirate',
    type: 'galleass',
    name: 'галера «Свята Урсула»',
    crew: 'мальтійські корсари',
    speed: 95,
    station: { centre: { lat: 37.4, lon: 25.2 }, radius: 220 },
  },
  'malice-scourge': {
    kind: 'pirate',
    type: 'frigate',
    name: 'фрегат «Бич Злоби»',
    crew: 'англійські капери',
    speed: 100,
    station: { centre: { lat: 38.0, lon: -25.0 }, radius: 320 },
    captain: { name: 'Джордж Кліффорд, граф Камберленд', level: 38 },
  },
  roebuck: {
    kind: 'pirate',
    type: 'pinnace',
    name: 'пінаса «Козуля»',
    crew: 'англійські капери',
    speed: 105,
    station: { centre: { lat: 39.3, lon: -30.0 }, radius: 280 },
  },
  'la-sirene': {
    kind: 'pirate',
    type: 'pinnace',
    name: 'пінаса «Сирена»',
    crew: 'французькі корсари',
    speed: 105,
    station: { centre: { lat: 20.0, lon: -73.5 }, radius: 320 },
  },
  dragon: {
    kind: 'pirate',
    type: 'frigate',
    name: 'фрегат «Дракон»',
    crew: 'англійські капери',
    speed: 100,
    station: { centre: { lat: 13.4, lon: -77.5 }, radius: 360 },
  },
  kunjali: {
    kind: 'pirate',
    type: 'ghurab',
    name: 'гураб «Кунхалі»',
    crew: 'малабарські корсари',
    speed: 95,
    station: { centre: { lat: 11.8, lon: 74.6 }, radius: 280 },
    captain: { name: 'Кунхалі Маракар', level: 36 },
  },
  'malabar-hawk': {
    kind: 'pirate',
    type: 'dhow',
    name: 'дау «Шахін»',
    crew: 'малабарські корсари',
    speed: 110,
    station: { centre: { lat: 18.5, lon: 71.8 }, radius: 300 },
  },
  armada: {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сан-Мартін»',
    crew: 'армада Іспанії',
    speed: 75,
    station: { centre: { lat: 38.4, lon: -10.2 }, radius: 220 },
  },
  'genoa-galley': {
    kind: 'navy',
    type: 'galleass',
    name: 'галеас «Капітана»',
    crew: 'флот Генуї',
    speed: 85,
    station: { centre: { lat: 43.6, lon: 8.6 }, radius: 170 },
  },
  'ottoman-squadron': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Султана»',
    crew: 'ескадра Османів',
    speed: 80,
    station: { centre: { lat: 32.6, lon: 28.5 }, radius: 240 },
  },
  'royal-navy': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Ковчег Королівський»',
    crew: 'флот Англії',
    speed: 80,
    station: { centre: { lat: 50.2, lon: -2.5 }, radius: 200 },
  },
  'dutch-squadron': {
    kind: 'navy',
    type: 'frigate',
    name: 'фрегат «Амелія»',
    crew: 'флот Сполучених провінцій',
    speed: 90,
    station: { centre: { lat: 53.0, lon: 3.6 }, radius: 180 },
  },
  'venetian-galley': {
    kind: 'navy',
    type: 'galleass',
    name: 'галеас «Капітана Венеції»',
    crew: 'флот Венеції',
    speed: 85,
    station: { centre: { lat: 43.8, lon: 14.6 }, radius: 130 },
  },
  'portuguese-squadron': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сан-Крістован»',
    crew: 'ескадра Португалії',
    speed: 80,
    station: { centre: { lat: 38.4, lon: -27.5 }, radius: 300 },
  },
  'indies-guard': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сантьяго»',
    crew: 'варта Індій',
    speed: 80,
    station: { centre: { lat: 17.5, lon: -78.5 }, radius: 480 },
    inspects: true,
  },
  'flota-capitana': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Санта-Маргарита»',
    crew: 'охорона срібного флоту',
    speed: 70,
    station: { centre: { lat: 23.6, lon: -82.4 }, radius: 60 },
    schedule: TREASURE_FLEET,
    inspects: true,
  },
  'goa-armada': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сан-Томе»',
    crew: 'армада Гоа',
    speed: 80,
    station: { centre: { lat: 13.5, lon: 73.0 }, radius: 520 },
    inspects: true,
  },
  'jin-he': {
    kind: 'trader',
    type: 'junk',
    name: 'джонка «Цзінь Хе»',
    speed: 85,
    homePort: 'macao',
    waters: ['farEast'],
  },
  'shun-feng': {
    kind: 'trader',
    type: 'junk',
    name: 'джонка «Шунь Фен»',
    speed: 85,
    homePort: 'manila',
    waters: ['farEast'],
  },
  'suetsugu-maru': {
    kind: 'trader',
    type: 'shuinsen',
    name: 'сюїнсен «Суецуґу-мару»',
    speed: 90,
    homePort: 'nagasaki',
    waters: ['farEast'],
  },
  kedah: {
    kind: 'trader',
    type: 'junk',
    name: 'джонка «Кедах»',
    speed: 85,
    homePort: 'bantam',
    waters: ['farEast', 'indian'],
  },
  graca: {
    kind: 'trader',
    type: 'carrack',
    name: 'каракка «Носса-Сеньйора-да-Граса»',
    speed: 65,
    homePort: 'macao',
    schedule: BLACK_SHIP,
  },
  'espiritu-santo': {
    kind: 'trader',
    type: 'galleon',
    name: 'галеон «Еспіріту-Санто»',
    speed: 90,
    homePort: 'manila',
    schedule: MANILA_GALLEON,
    astern: 0,
  },
  'san-geronimo': {
    kind: 'trader',
    type: 'galleon',
    name: 'галеон «Сан-Херонімо»',
    speed: 90,
    homePort: 'manila',
    schedule: MANILA_GALLEON,
    astern: 25,
  },
  wokou: {
    kind: 'pirate',
    type: 'junk',
    name: 'джонка «Хайлун»',
    crew: 'воко',
    speed: 100,
    station: { centre: { lat: 24.0, lon: 119.2 }, radius: 320 },
    captain: { name: 'Лі Дань', level: 30 },
  },
  'moro-raider': {
    kind: 'pirate',
    type: 'xebec',
    name: 'ланонг «Сангіль»',
    crew: 'моро з Магінданао',
    speed: 115,
    station: { centre: { lat: 9.0, lon: 124.0 }, radius: 260 },
  },
  'manila-squadron': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сан-Дієго»',
    crew: 'ескадра Маніли',
    speed: 80,
    station: { centre: { lat: 14.3, lon: 120.0 }, radius: 420 },
    inspects: true,
  },
  'widows-lot': {
    kind: 'pirate',
    type: 'frigate',
    name: 'фрегат «Вдовина доля»',
    crew: 'люди Мартена Крука',
    speed: 95,
    station: { centre: { lat: 31, lon: -20.5 }, radius: 150 },
    captain: { name: 'Мартен Крук', level: 24 },
  },
  'wet-nail': {
    kind: 'pirate',
    type: 'xebec',
    name: 'шебека «Мокрий цвях»',
    crew: 'люди Мартена Крука',
    speed: 105,
    station: { centre: { lat: 31, lon: -20.5 }, radius: 150 },
  },
  'kings-flagship': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сан-Мартін»',
    crew: 'королівські моряки',
    speed: 85,
    station: { centre: { lat: 31, lon: -20.5 }, radius: 150 },
    captain: { name: 'дон Алонсо де Леон', level: 28 },
  },
  'kings-second': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сан-Матео»',
    crew: 'королівські моряки',
    speed: 85,
    station: { centre: { lat: 31, lon: -20.5 }, radius: 150 },
    captain: { name: 'дон Дієго Тельєс', level: 22 },
  },
  'kings-third': {
    kind: 'navy',
    type: 'frigate',
    name: 'фрегат «Санта-Ана»',
    crew: 'королівські моряки',
    speed: 100,
    station: { centre: { lat: 31, lon: -20.5 }, radius: 150 },
    captain: { name: 'дон Луїс Вальдес', level: 20 },
  },
} as const satisfies Record<NpcId, NpcSpec>

const escort = (name: string, type: ShipTypeId, cannons: number, crew: number, speed: number): Escort => ({
  name,
  type,
  cannons,
  crew,
  speed,
})

/**
 * The lighter ships that sail with each warship. A squadron sent after an
 * outlaw takes one or both: a frigate to hold her, a pinnace or a
 * galizabra to run her down. Names are of the kind each navy gave its ships
 * around 1600.
 */
export const NAVY_ESCORTS = {
  armada: [
    escort('фрегат «Сан-Антоніо»', 'frigate', 16, 90, 100),
    escort('галізабра «Сан-Хуан»', 'galizabra', 10, 50, 105),
  ],
  'genoa-galley': [
    escort('фрегат «Санта-Марія»', 'frigate', 14, 80, 100),
    escort('пінас «Сан-Лоренцо»', 'pinnace', 8, 40, 100),
  ],
  'ottoman-squadron': [
    escort('шебека «Шахін»', 'xebec', 12, 80, 110),
    escort('шебека «Ейлер»', 'xebec', 10, 70, 110),
  ],
  'royal-navy': [
    escort('фрегат «Тигр»', 'frigate', 18, 100, 100),
    escort('пінас «Мерлін»', 'pinnace', 8, 40, 100),
  ],
  'dutch-squadron': [
    escort('фрегат «Гауден Леув»', 'frigate', 16, 90, 105),
    escort('пінас «Брак»', 'pinnace', 8, 40, 100),
  ],
  'venetian-galley': [
    escort('фрегат «Фенікс»', 'frigate', 14, 80, 100),
    escort('пінас «Сан-Марко»', 'pinnace', 8, 40, 100),
  ],
  'portuguese-squadron': [
    escort('галізабра «Сан-Мігел»', 'galizabra', 12, 60, 105),
    escort('каравела «Сан-Бенту»', 'caravel', 6, 30, 100),
  ],
  'indies-guard': [
    escort('фрегат «Сан-Хосе»', 'frigate', 16, 90, 100),
    escort('галізабра «Санта-Тереза»', 'galizabra', 10, 50, 105),
  ],
  'flota-capitana': [
    escort('фрегат «Сан-Франсіско»', 'frigate', 16, 90, 95),
    escort('пінас «Сан-Ігнасіо»', 'pinnace', 8, 40, 95),
  ],
  'goa-armada': [
    escort('галеота «Сан-Жуан»', 'pinnace', 8, 40, 105),
    escort('каравела «Санта-Луція»', 'caravel', 6, 30, 100),
  ],
  'manila-squadron': [
    escort('галізабра «Сан-Бартоломе»', 'galizabra', 10, 50, 105),
    escort('джонка «Сан-Педро»', 'junk', 6, 40, 95),
  ],
} as const satisfies Partial<Record<NpcId, readonly Escort[]>>

/**
 * The crown each warship serves: a captain in bad standing there is hunted by
 * her squadron. Portugal's squadron serves Philip of Spain (the crowns were
 * one from 1580). The silver fleet's capitana keeps to her convoy and hunts no one.
 */
export const NAVY_STATE = {
  armada: 'spain',
  'genoa-galley': 'genoa',
  'ottoman-squadron': 'ottoman',
  'royal-navy': 'england',
  'dutch-squadron': 'dutchRepublic',
  'venetian-galley': 'venice',
  'portuguese-squadron': 'spain',
  'indies-guard': 'spain',
  'goa-armada': 'spain',
  'manila-squadron': 'spain',
} as const satisfies Partial<Record<NpcId, StateId>>

/** The crown a warship serves, if she is sent after captains in bad standing. */
export const navyStateOf = (id: NpcId): StateId | undefined =>
  (NAVY_STATE as Partial<Record<NpcId, StateId>>)[id]

/** The escorts a warship can call on; none for merchants and pirates. */
export const escortsOf = (id: NpcId): readonly Escort[] =>
  (NAVY_ESCORTS as Partial<Record<NpcId, readonly Escort[]>>)[id] ?? []

/** Days a merchant lies in port between voyages, at least and at most. */
export const TRADER_REST_DAYS = { min: 1, max: 3 } as const

/** Days a cruiser drifts on her station before choosing the next spot to sail to. */
export const CRUISER_REST_DAYS = { min: 0, max: 2 } as const

/**
 * Days before a ship sunk or taken is replaced: a new hull fitted out and a
 * new crew found. Merchants come back soonest, from their home port; pirates
 * take longest to find another ship and men willing to sail her.
 */
export const REPLACEMENT_DAYS = {
  trader: { min: 10, max: 20 },
  pirate: { min: 30, max: 45 },
  navy: { min: 20, max: 30 },
} as const satisfies Record<NpcKind, { min: number; max: number }>

/** Share of merchants that set out with an empty hold, looking for a cargo. */
export const EMPTY_HOLD_CHANCE = 0.15

/** Share of merchants that set out laden to the gunwales. */
export const FULL_HOLD_CHANCE = 0.25

/** The rest carry somewhere between this share of their hold and a full one. */
export const PART_LOAD_MIN = 0.2

/** Kinds of goods a merchant carries, at most. */
export const MAX_CARGO_KINDS = 3

/** From this load up a merchant sits low in the water, and the lookout can tell. */
export const LADEN_LOAD = 0.7
