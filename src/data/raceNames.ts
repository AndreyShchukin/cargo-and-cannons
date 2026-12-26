import { MAX_NAME_LENGTH } from './captain.ts'

/** Shortest name that may stand in the shared table. */
const MIN_NAME_LENGTH = 2

/** Letters of any alphabet, with the marks that real names have between them. */
const NAME = /^\p{L}[\p{L}\p{M} .'’ʼ-]*$/u

/** Latin letters that pass for Cyrillic ones. */
const LOOKALIKES: Record<string, string> = {
  a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', i: 'і', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у',
}

/** Roots that no decent name contains. */
const FOUL_ROOTS = [
  'хуй', 'хує', 'хуе', 'хуї', 'хуя', 'пизд', 'пізд', 'йоб', 'ёб', 'заєб', 'заеб', 'уєб', 'уеб', 'виєб',
  'виеб', 'їбат', 'їбан', 'ебат', 'ебан', 'бляд', 'блят', 'гандон', 'підор', 'пидор', 'підар', 'пидар',
  'мудак', 'мудил', 'залуп', 'гітлер', 'гитлер', 'fuck', 'nigger', 'nigga', 'faggot', 'hitler', 'cunt',
]
/** Words that are foul only on their own: longer names have them inside by chance. */
const FOUL_WORDS = ['сука', 'суки', 'бля', 'жид', 'жиди', 'shit', 'bitch', 'dick', 'nazi', 'нацист']

const asCyrillic = (text: string): string =>
  [...text].map((letter) => LOOKALIKES[letter] ?? letter).join('')

const isFoul = (name: string): boolean => {
  const low = name.toLowerCase()
  const joined = low.replace(/[^\p{L}]/gu, '')
  return (
    [joined, asCyrillic(joined)].some((text) => FOUL_ROOTS.some((root) => text.includes(root))) ||
    low
      .split(/[^\p{L}]+/u)
      .some((word) => FOUL_WORDS.includes(word) || FOUL_WORDS.includes(asCyrillic(word)))
  )
}

/** The name as it will stand in the table, or undefined if it may not stand there. */
export const raceName = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string') return undefined
  const name = raw.normalize('NFC').trim().replace(/\s+/g, ' ')
  const { length } = [...name]
  if (length < MIN_NAME_LENGTH || length > MAX_NAME_LENGTH) return undefined
  return NAME.test(name) && !isFoul(name) ? name : undefined
}
