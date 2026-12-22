import { NAVY_STATE, NPCS } from '../../data/fleet.ts'
import { LICENCE_STATE } from '../../data/licences.ts'
import { PORTS, PORT_IDS } from '../../data/ports.ts'
import { CAPITALS, PORT_STATE, STATE_IDS, STATES, type StateId } from '../../data/states.ts'
import { FRIEND_DISCOUNT, FRIENDLY_FROM, HOSTILE_BELOW } from '../../engine/reputation.ts'
import { STATE_STORIES } from './stateStories.ts'
import type { Article, Tip } from './types.ts'
import { share } from './words.ts'

const portsOf = (stateId: StateId) => PORT_IDS.filter((id) => PORT_STATE[id] === stateId)

const navyNames = (stateId: StateId): string[] =>
  Object.entries(NAVY_STATE)
    .filter(([, owner]) => owner === stateId)
    .map(([ship]) => NPCS[ship as keyof typeof NAVY_STATE].name)

const stateTips = (stateId: StateId): Tip[] => {
  const navy = navyNames(stateId)
  return [
    {
      icon: 'star',
      title: `Друг від +${FRIENDLY_FROM}`,
      text: `Товари дешевші на ${share(FRIEND_DISCOUNT)}, збори вдвічі менші, можна купити землю.`,
    },
    {
      icon: 'warning',
      title: `Ворог нижче −${Math.abs(HOSTILE_BELOW)}`,
      text:
        navy.length > 0
          ? 'Доручень не дають, а ескадра йде тебе арештувати.'
          : 'Доручень не дають, збори вищі.',
    },
    ...(stateId === LICENCE_STATE
      ? [
          {
            icon: 'scroll',
            title: 'Закриті колонії',
            text: 'За океаном чужинцям потрібна ліцензія.',
          } as const,
        ]
      : []),
    ...(navy.length > 0
      ? [{ icon: 'pennant', title: 'Флот у морі', text: `${navy.join(', ')}.` } as const]
      : []),
  ]
}

const stateArticle = (id: StateId): Article[] => {
  const story = STATE_STORIES[id]
  const ports = portsOf(id)
  if (!story || ports.length === 0) return []
  const capital = CAPITALS.find((city) => city.stateId === id)
  return [
    {
      id,
      name: STATES[id].name,
      note: ports.length === 1 ? PORTS[ports[0] ?? 'lisbon'].name : `портів: ${ports.length}`,
      picture: { kind: 'state', stateId: id },
      about: story.about,
      stats: [
        { icon: 'anchor', label: 'Портів', value: String(ports.length) },
        { icon: 'pennant', label: 'Ескадр', value: String(navyNames(id).length) },
        ...(capital ? [{ icon: 'star', label: 'Столиця', value: capital.name } as const] : []),
      ],
      links: [
        {
          label: 'Порти',
          links: ports.map((portId) => ({
            name: PORTS[portId].name,
            to: { chapter: 'ports' as const, article: portId },
          })),
        },
      ],
      tips: stateTips(id),
      details: [
        {
          label: 'Як подружитися',
          text: 'Виконуй доручення в її портах і вчасно привозь туди пасажирів.',
        },
        { label: 'Як посваритися', text: 'Нападай на її торговців або провалюй доручення.' },
        {
          label: 'Як помиритися',
          text: 'Канцелярія в порту за гроші поверне погану репутацію до нуля.',
        },
      ],
      history: story.history,
    },
  ]
}

/** Only the countries whose ports a captain can reach; the rest are colours on the map. */
export const STATE_ARTICLES: readonly Article[] = STATE_IDS.flatMap(stateArticle)
