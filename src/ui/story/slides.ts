import camp from '../island/art/camp.svg?url'
import farewell from '../island/art/farewell.svg?url'
import hoy from '../island/art/hoy.svg?url'
import ducatsWide from './art/ducats-wide.svg?url'
import ducats from './art/ducats.svg?url'
import fogLeft from './art/fog-left.svg?url'
import fogRight from './art/fog-right.svg?url'
import fogShip from './art/fog-ship.svg?url'
import fogShore from './art/fog-shore.svg?url'
import nightPeople from './art/night-people.svg?url'
import nightQuay from './art/night-quay.svg?url'
import nightShip from './art/night-ship.svg?url'
import stormBack from './art/storm-back.svg?url'
import stormBolt from './art/storm-bolt.svg?url'
import stormFront from './art/storm-front.svg?url'
import stormShip from './art/storm-ship.svg?url'
import stormSky from './art/storm-sky.svg?url'
import townBirds from './art/town-birds.svg?url'
import townPeople from './art/town-people.svg?url'
import town from './art/town.svg?url'
import yardFire from './art/yard-fire.svg?url'
import yardHammer from './art/yard-hammer.svg?url'
import yardHoy from './art/yard-hoy.svg?url'
import yardPeople from './art/yard-people.svg?url'
import yard from './art/yard.svg?url'

/** How a layer of the picture moves; each is a `story-…` class in index.css. */
export type Motion =
  | 'rock'
  | 'toss'
  | 'walk'
  | 'flash'
  | 'swell-back'
  | 'swell-front'
  | 'part-left'
  | 'part-right'
  | 'drift-in'
  | 'fly'
  | 'hammer'
  | 'flicker'
  | 'near'
  | 'sail'

/** `wideSrc` takes the place of `src` where the picture is much wider than it is high. */
export type Layer = { src: string; wideSrc?: string; motion?: Motion }

export type Slide = {
  id: string
  title: string
  text: readonly string[]
  /** From the back to the front; all are drawn on the same 1112 × 552 sheet. */
  layers: readonly Layer[]
  /** The part of the sheet an upright phone keeps in sight. */
  focus: string
  weather?: 'rain' | 'compass'
}

/** How the captain came to have a ship, a thousand ducats and forty people waiting. */
export const SLIDES: readonly [Slide, ...Slide[]] = [
  {
    id: 'night',
    title: 'Ті, кому нікуди',
    text: [
      'Осінь 1599 року. Уночі від причалу тихо відходить корабель. На борту погорільці, боржники, утікачі від війни та чужої віри.',
      'Вони заплатили за дорогу через океан. Твоє місце біля керма.',
    ],
    layers: [
      { src: nightQuay },
      { src: nightShip, motion: 'rock' },
      { src: nightPeople, motion: 'walk' },
    ],
    focus: '56%',
  },
  {
    id: 'storm',
    title: 'Дев’ята ніч',
    text: [
      'Шторм ламає щогли одну за одною. Капітана забирає хвиля, а кермо лишається тобі.',
      'До ранку ніхто не спить. Ілзе, повитуха, рахує людей уголос. Щоразу виходить сорок.',
    ],
    layers: [
      { src: stormSky },
      { src: stormBolt, motion: 'flash' },
      { src: stormBack, motion: 'swell-back' },
      { src: stormShip, motion: 'toss' },
      { src: stormFront, motion: 'swell-front' },
    ],
    focus: '50%',
    weather: 'rain',
  },
  {
    id: 'shore',
    title: 'Берег, якого немає',
    text: [
      'На третій день із туману виходить гора. На карті тут сама вода, а компас крутиться, мов дзиґа.',
      'Це острів Святого Брендана. Про нього співають у тавернах, та ніхто ще не знайшов його двічі.',
    ],
    layers: [
      { src: fogShore },
      { src: fogShip, motion: 'drift-in' },
      { src: fogLeft, motion: 'part-left' },
      { src: fogRight, motion: 'part-right' },
    ],
    focus: '52%',
    weather: 'compass',
  },
  {
    id: 'town',
    title: 'Порожнє місто',
    text: [
      'На березі стоїть кам’яний причал на сорок кораблів. За ним пусті доми, дзвін без мотузки й жодної могили.',
      'Хтось жив тут сто років тому і зник. Ваш корабель далі не попливе, тож люди лишаються.',
    ],
    layers: [{ src: town }, { src: townBirds, motion: 'fly' }, { src: townPeople, motion: 'near' }],
    focus: '46%',
  },
  {
    id: 'hoy',
    title: 'Хой із уламків',
    text: [
      'Самою рибою зиму не перебути. Томе, корабельний тесля, збирає з уламків маленький хой.',
      'Течії тут зносять кожного, але дорогу крізь туман пам’ятаєш ти. Більше ніхто.',
    ],
    layers: [
      { src: yard },
      { src: yardHoy },
      { src: yardPeople },
      { src: yardHammer, motion: 'hammer' },
      { src: yardFire, motion: 'flicker' },
    ],
    focus: '46%',
  },
  {
    id: 'ducats',
    title: 'Тисяча дукатів',
    text: [
      'Увечері по колу пускають шматок парусини. Обручка Ілзе, ґудзики Томе, срібна ложка, яку ніхто не визнав своєю.',
      'Разом виходить тисяча дукатів. Це все, що вони мають, і все це віддають тобі.',
    ],
    layers: [{ src: ducats, wideSrc: ducatsWide, motion: 'near' }],
    focus: '50%',
  },
  {
    id: 'farewell',
    title: 'Привези зерна',
    text: [
      'Сорок людей стоять на березі й дивляться, як ти відпливаєш. Ніхто не просить повернутися. Просять привезти зерна.',
      'Колись на цьому місці може стояти вільне місто. Поки що тут намети, і все починається з першого рейсу.',
    ],
    layers: [{ src: camp }, { src: farewell }, { src: hoy, motion: 'sail' }],
    focus: '39%',
  },
]
