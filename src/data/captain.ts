/** Who the player is: the captain's name and the name painted on the stern. */
export type Captain = { name: string; shipName: string }

/** Longest name the new-game form takes, so it fits the HUD on a phone. */
export const MAX_NAME_LENGTH = 24

export const DEFAULT_CAPTAIN: Captain = { name: 'Безіменний', shipName: 'Надія' }

/** Captains' names a sailor of 1600 might have heard in any port from Gdańsk to Alexandria. */
export const CAPTAIN_NAME_IDEAS = [
  'Андрій Корсак',
  'Педру Алваріш',
  'Ян Вандерберг',
  'Джованні Спінола',
  'Мартин Гданський',
  'Дієго де Сільва',
  'Томас Рейнолдс',
  'Ганс Кремер',
  'Луїш Перейра',
  'Віллем Баренц',
  'Франческо Доріа',
  'Самійло Кішка',
] as const

/** Ship names in the taste of the time: saints, virtues, beasts and good omens. */
export const SHIP_NAME_IDEAS = [
  'Надія',
  'Санта Марія',
  'Золотий Лев',
  'Морська Діва',
  'Фортуна',
  'Святий Миколай',
  'Червоний Олень',
  'Віра',
  'Пелікан',
  'Біла Чайка',
  'Добра Звістка',
  'Стріла',
  'Святий Георгій',
  'Зоря',
] as const

/** Trims a typed name, squeezes inner spaces and cuts it to the longest the HUD can show. */
export const cleanName = (typed: string): string =>
  typed.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH).trim()

/** A name from the list other than the one already there, so the dice always change something. */
export const pickIdea = <T extends string>(
  ideas: readonly [T, ...T[]],
  current: string,
  random: () => number = Math.random,
): T => {
  const others = ideas.filter((idea) => idea !== current)
  return others[Math.floor(random() * others.length)] ?? ideas[0]
}
