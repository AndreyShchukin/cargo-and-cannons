import type { CrownId } from '../../data/freeCity.ts'

/** The crowns as the island speaks of them: names short enough for a shield, and what each will say. */

/** Under a shield on the wall of the town hall. */
export const CROWN_SHORT: Record<CrownId, string> = {
  england: 'Англія',
  dutchRepublic: 'Провінції',
  france: 'Франція',
  denmark: 'Данія',
  empire: 'Імперія',
  poland: 'Посполита',
  genoa: 'Генуя',
  venice: 'Венеція',
  ottoman: 'Османи',
  mughal: 'Моголи',
  banten: 'Бантен',
  japan: 'Японія',
}

/** Whose seal it is: «печатка Англії». */
export const CROWN_NAME: Record<CrownId, string> = {
  england: 'Англії',
  dutchRepublic: 'Сполучених провінцій',
  france: 'Франції',
  denmark: 'Данії',
  empire: 'імперії',
  poland: 'Речі Посполитої',
  genoa: 'Генуї',
  venice: 'Венеції',
  ottoman: 'Османської імперії',
  mughal: 'Великих Моголів',
  banten: 'Бантена',
  japan: 'Японії',
}

/** Why a country may sign, as the council sees it. */
export const CROWN_REASON: Record<CrownId, string> = {
  england: 'Англійці підпишуть усе, що зіпсує Мадриду сніданок.',
  dutchRepublic: 'Вони самі колись сказали королю «ні». Нас зрозуміють без перекладу.',
  france: 'Франція з нами згодна. Вона завжди згодна, коли Іспанія проти.',
  denmark: 'Данці люблять порядок, острови й тих, хто платить мито вчасно.',
  empire: 'Любек торгував вільно, ще коли Мадрид був селом.',
  poland: 'Там кожен шляхтич сам собі корона. Наш лист їх розчулить.',
  genoa: 'Генуя дає Іспанії гроші в борг, тож знає ціну її дружбі.',
  venice: 'Місто на воді, без короля. Можна сказати, рідня.',
  ottoman: 'Стамбул підпише. Іспанського посла там якраз не пустили на обід.',
  mughal: 'У Сураті спитають, де це. Покажи пальцем на захід і не поспішай.',
  banten: 'Там чужих кораблів більше, ніж своїх. Нас мають за сусідів.',
  japan: 'У Наґасакі люблять гарний почерк. Беатріс переписувала тричі.',
}
