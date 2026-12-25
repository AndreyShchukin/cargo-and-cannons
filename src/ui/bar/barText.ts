import { PORT_IDS, type PortId } from '../../data/ports.ts'
import { type GameState } from '../../state/game.ts'
import { TAVERN_LOOKS } from '../tavernLooks.ts'

const pick = <T>(list: readonly [T, ...T[]], key: number): T => list[key % list.length] ?? list[0]

const KRAKEN_TALES = [
  'Тихо всі, це ж капітан, що поклав Кракена! Місце біля вогню!',
  'Кажуть, друге око звіра лежить у твоїй каюті й світиться вночі. Правда?',
  'Онуки не повірять, що я наливав тому, хто вбив Кракена.',
] as const

/** The keeper's first words: the same all day, and proud ones once the captain has slain the Kraken. */
export const keeperGreeting = (game: GameState, portId: PortId): string => {
  if (game.career.krakens) return pick(KRAKEN_TALES, game.day)
  const { treat } = TAVERN_LOOKS[portId]
  return pick(
    [
      'Сідай, капітане. У мене чують усе, що діється на морі, і то раніше за магістрат.',
      `Почастую ${treat}, а новини в мене безплатні.`,
      'З моря? Видно по чоботях. Питай, що треба, поки людей небагато.',
      'Корабель добрий, бачив у вікно. Розказуй, куди далі, або слухай, що кажуть інші.',
    ],
    game.day + PORT_IDS.indexOf(portId),
  )
}

/** The same man always greets the same way. */
export const sailorGreeting = (from: PortId): string =>
  pick(
    [
      'Пригости, капітане, і я розкажу, що в нас почім. Ринок удома я знаю.',
      'Щойно з дороги. Ціни пам’ятаю добре, а от горло пересохло.',
      'Збираєшся до нас? Спершу спитай, що там купують.',
      'За кухоль розкажу все: що в нас дешево, а що з руками відірвуть.',
    ],
    PORT_IDS.indexOf(from),
  )

export const sailorOnTown = (from: PortId, portId: PortId): string =>
  pick(
    [
      `Людно, гамірно, і пахне ${TAVERN_LOOKS[portId].smell}. Мені подобається.`,
      'Причал тісний, зате люди веселі. Удома навпаки.',
      'Перший день завжди добрий. На третій кінчаються гроші, і вже не так весело.',
      'Наливають чесно. А для моряка це половина міста.',
    ],
    PORT_IDS.indexOf(from) + PORT_IDS.indexOf(portId),
  )
