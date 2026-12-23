import { describe, expect, it } from 'vitest'
import { GOOD_IDS } from '../src/data/goods.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { SHIP_TYPE_IDS, SHIP_TYPES } from '../src/data/ships.ts'
import { PORT_STATE } from '../src/data/states.ts'
import { SKILL_IDS } from '../src/data/skills.ts'
import { PORT_GAME, TAVERN_GAME_IDS, TAVERN_GAMES } from '../src/data/tavernGames.ts'
import { WORKSHOP_IDS } from '../src/data/workshops.ts'
import { CONTRACT_MIN_HOLD } from '../src/engine/errands.ts'
import { CHAPTER_LIST, CHAPTERS, findArticle } from '../src/ui/encyclopedia/chapters.ts'
import { DETAILS } from '../src/ui/encyclopedia/details.ts'
import type { Article, ChapterId } from '../src/ui/encyclopedia/types.ts'

const idsOf = (chapter: ChapterId): string[] =>
  (CHAPTERS[chapter].articles as readonly Article[]).map(({ id }) => id)

const ALL = CHAPTER_LIST.flatMap((chapter) => chapter.articles)

describe('encyclopedia', () => {
  it('has an article on every ship, port, good and workshop, and on every country with a port', () => {
    expect(idsOf('ships').sort()).toEqual([...SHIP_TYPE_IDS].sort())
    expect(idsOf('ports').sort()).toEqual([...PORT_IDS].sort())
    expect(idsOf('goods').sort()).toEqual([...GOOD_IDS].sort())
    expect(idsOf('estate')).toEqual(expect.arrayContaining([...WORKSHOP_IDS]))
    expect(idsOf('states').sort()).toEqual([...new Set(Object.values(PORT_STATE))].sort())
  })

  it('has an article with the rules of every tavern game, linked with the ports that play it', () => {
    expect(idsOf('games').sort()).toEqual(['gaming-table', ...TAVERN_GAME_IDS].sort())
    for (const id of TAVERN_GAME_IDS) {
      const article = findArticle({ chapter: 'games', article: id })
      expect(article?.rules).toEqual(TAVERN_GAMES[id].rules)
      const ports = article?.links?.[0]?.links.map(({ to }) => to.article) ?? []
      expect(ports.length, id).toBeGreaterThan(0)
      for (const portId of PORT_IDS) expect(ports.includes(portId)).toBe(PORT_GAME[portId] === id)
    }
  })

  it('lists every skill once', () => {
    const listed = ALL.flatMap(({ list }) => list?.items ?? []).flatMap(({ skill }) => skill ?? [])
    expect(listed.sort()).toEqual([...SKILL_IDS].sort())
  })

  it('never repeats an id within a chapter', () => {
    for (const { id } of CHAPTER_LIST) expect(new Set(idsOf(id)).size).toBe(idsOf(id).length)
  })

  it('links only to articles that exist, by their own names', () => {
    const links = ALL.flatMap(({ links = [] }) => links).flatMap(({ links }) => links)
    expect(links.length).toBeGreaterThan(100)
    for (const { name, to } of links) expect(findArticle(to)?.name).toBe(name)
  })

  it('gives every article its short part and its small print', () => {
    for (const article of ALL) {
      expect(article.about, article.id).not.toBe('')
      expect(article.tips.length, article.id).toBeGreaterThan(0)
      expect(article.details.length + (article.rules?.length ?? 0), article.id).toBeGreaterThan(0)
    }
  })

  it('has no small print left without an article', () => {
    const ids = new Set(ALL.map(({ id }) => id))
    for (const id of Object.keys(DETAILS)) expect(ids).toContain(id)
  })

  it('writes no broken values', () => {
    expect(JSON.stringify(ALL)).not.toMatch(/undefined|NaN|\[object|Infinity/)
  })

  it('names the ships that can take a great contract', () => {
    const able = SHIP_TYPE_IDS.filter((id) => SHIP_TYPES[id].hold >= CONTRACT_MIN_HOLD)
    const tip = findArticle({ chapter: 'trade', article: 'contracts' })?.tips[0]?.text.toLowerCase()
    for (const id of able) expect(tip).toContain(SHIP_TYPES[id].name.toLowerCase().slice(0, -1))
    expect(able).toHaveLength(4)
  })
})
