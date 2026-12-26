import type { OfficerRole } from '../../data/crew.ts'
import type { PortId } from '../../data/ports.ts'
import {
  bandana,
  beret,
  broadHat,
  buttons,
  coif,
  crossedRobe,
  darker,
  flatCollar,
  fullBeard,
  goatee,
  knitCap,
  lapels,
  line,
  locks,
  longHair,
  moustache,
  openShirt,
  oval,
  ruff,
  sash,
  scarf,
  shape,
  topknot,
  turban,
  whiskers,
  type FigureLook,
  type Part,
} from './figure.ts'
import { crowdOf, originOf, type Origin } from './origins.ts'
import {
  astrolabeAndChart,
  BRASS,
  flaskAndChest,
  foldedArms,
  ladle,
  malletAndPlank,
  quillAndLedger,
  scalesAndPurse,
  spyglass,
  sword,
} from './props.ts'

/** Everyone who can sit at the hiring table. */
export type Post = OfficerRole | 'steward' | 'captain'

type List<T> = readonly [T, ...T[]]

const pick = <T>(list: List<T>, key: number): T => list[key % list.length] ?? list[0]

const keyOf = (text: string): number =>
  [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)

const SKINS = {
  north: ['#e3b792', '#dcab86', '#e0b08a'],
  south: ['#d6a07a', '#c98f66', '#dcab86'],
  levant: ['#bd8357', '#c99468', '#a9744c'],
  india: ['#8f5f3f', '#a06c48', '#7d5236'],
  malay: ['#b07a50', '#a46f48', '#bd875c'],
  china: ['#dcae82', '#d3a274'],
  japan: ['#dcae82', '#e0b48a'],
} as const satisfies Record<Origin, List<string>>

const HAIRS = {
  north: ['#8a5a2c', '#6e5a40', '#5c2c18', '#a9793f', '#4a2f1c'],
  south: ['#33211a', '#4a2f1c', '#5a2f1a', '#2a1c14'],
  levant: ['#2a1c14', '#33241a'],
  india: ['#1c1412', '#2a1c14'],
  malay: ['#1c1412', '#241812'],
  china: ['#1c1614'],
  japan: ['#1c1614'],
} as const satisfies Record<Origin, List<string>>

const GREYS = ['#8d8375', '#a9a59c', '#7d7468'] as const
const DARK_EYES = ['#3a2616', '#43301c', '#20140e'] as const
const LIGHT_EYES = ['#4d6b72', '#52654e', '#5b4a26', '#3f5560'] as const

const isEuropean = (origin: Origin): boolean => origin === 'north' || origin === 'south'

/** What the trade itself settles, whoever holds the post. */
type Trade = {
  coats: List<string>
  wide: number
  neck?: number
  /** How many in four are grey-haired. */
  greys: number
  hats: List<Part>
  collar: (skin: string) => Part
  front: (coat: string) => string
  beards: List<(hair: string) => Part>
  behind: (hair: string) => Part | undefined
  held: (coat: string, skin: string) => string
  extra?: Partial<FigureLook>
}

const full =
  (length: number, width = 0) =>
  (hair: string) =>
    fullBeard(hair, length, width)
const mustached = (curl: number) => (hair: string) => () => moustache(hair, curl)

const TRADES = {
  navigator: {
    coats: ['#33505c', '#4a5a46', '#4a4250'],
    wide: 0,
    greys: 3,
    hats: [
      broadHat('#2e2a28', '#6e5a2e'),
      knitCap('#3f4a4e', '#5a686c'),
      broadHat('#4a3a2a', '#2e2218'),
    ],
    collar: () => scarf('#7d7a3e'),
    front: () =>
      shape('M58 300L110 320L330 570H262Z', '#6b4526') +
      shape('M58 300L66 298L118 316L338 570H330Z', '#a87a45', 'opacity=".6"') +
      buttons(BRASS, 6),
    beards: [full(4, -2), full(-8, -4), goatee],
    behind: (hair) => locks(hair, 2),
    held: astrolabeAndChart,
    extra: { gaze: -1, lid: 3 },
  },
  merchant: {
    coats: ['#7a3324', '#4a4a30', '#54384a'],
    wide: 16,
    neck: 6,
    greys: 1,
    hats: [
      beret('#3b2c3a', '#c9a659'),
      beret('#2f3a34', '#b08a3e'),
      broadHat('#33261c', '#c9a659'),
    ],
    collar: () => ruff(),
    front: () => {
      const vest = '#c39a4e'
      const chain = 'M108 306C120 390 160 432 200 436C240 432 280 390 292 306'
      return (
        shape('M200 300L150 570H250Z', vest) +
        line(
          'M186 330L196 344L186 358M214 330L204 344L214 358M182 390L196 406L182 422M218 390L204 406L218 422M178 450L196 468L178 486M222 450L204 468L222 486',
          darker(vest, 0.5),
          2.4,
        ) +
        line(chain, '#8a5f1e', 11) +
        line(chain, BRASS, 7, 'stroke-dasharray="7 6"') +
        oval(200, 448, 17, 17, '#8a5f1e') +
        oval(200, 447, 14, 14, BRASS) +
        oval(200, 447, 7, 7, '#8a2f22')
      )
    },
    beards: [goatee, full(-10, -6), mustached(6)],
    behind: (hair) => locks(hair, -8),
    held: scalesAndPurse,
    extra: { smirk: 4, browTilt: -3 },
  },
  cook: {
    coats: ['#cdbf9f', '#b9ab88', '#c4a987'],
    wide: 24,
    neck: 12,
    greys: 1,
    hats: [bandana('#d8cba8', '#a8452f'), bandana('#a8583a'), bandana('#8a8a5a', '#e8dcb8')],
    collar: (skin) => openShirt('#d9ccac', skin),
    front: () =>
      shape('M112 372C160 390 240 390 288 372L312 570H88Z', '#e6dcc2') +
      shape('M250 384L288 372L312 570H262Z', '#6b5a3a', 'opacity=".28"') +
      line('M112 372L128 296M288 372L272 296', '#bfb08c', 9) +
      line(
        'M150 392C146 450 144 500 140 566M200 398V566M246 392C252 450 256 500 260 566',
        '#a59570',
        2.2,
        'opacity=".6"',
      ) +
      oval(168, 470, 16, 11, '#8a4a2a', 'opacity=".35"') +
      oval(236, 520, 20, 9, '#8a4a2a', 'opacity=".28"') +
      line('M92 430C160 446 240 446 308 430', '#8f7a4c', 7),
    beards: [mustached(8), full(-10, 0), mustached(2)],
    behind: () => undefined,
    held: ladle,
    extra: { hasStubble: true, hasEarring: true, browWidth: 8, smirk: 5, browTilt: -2 },
  },
  surgeon: {
    coats: ['#2f2b2e', '#3a3428', '#2e3638'],
    wide: -10,
    neck: -3,
    greys: 3,
    hats: [coif('#26211f'), beret('#26211f'), coif('#3a2a20')],
    collar: () => flatCollar(),
    front: (coat) =>
      shape('M190 300H212V570H188Z', darker(coat, 0.4)) +
      line('M190 300V570M212 300V570', '#4d464a', 2) +
      [0, 1, 2, 3, 4].map((i) => oval(201, 338 + i * 46, 4.5, 4.5, '#6e6668')).join('') +
      line('M84 330L250 570', '#5a3a20', 12) +
      line('M84 330L250 570', '#8a6238', 4, 'opacity=".7"'),
    beards: [goatee, full(2, -6), mustached(0)],
    behind: (hair) => locks(hair, -14),
    held: flaskAndChest,
    extra: {
      browTilt: 3,
      glasses:
        '<g fill="#dfeef0" fill-opacity=".22" stroke="#3a2a16" stroke-width="3.4"><circle cx="178" cy="165" r="19"/><circle cx="223" cy="165" r="19"/></g><path d="M197 161Q200.5 156 204 161" fill="none" stroke="#3a2a16" stroke-width="3.4"/><path d="M168 158L178 152M213 158L223 152" stroke="#fff" stroke-width="2.5" opacity=".6"/>',
    },
  },
  lieutenant: {
    coats: ['#a5814e', '#7a6a4a', '#8a6a42'],
    wide: 0,
    neck: 4,
    greys: 0,
    hats: [
      broadHat('#4a3322', '#8a3324', '#e8dcc0'),
      broadHat('#2e2a28', '#5c6233', '#b8a070'),
      broadHat('#5a4630', '#3f5a66', '#8a3324'),
    ],
    collar: () => flatCollar('#efe6d0'),
    front: () =>
      shape(
        'M130 292C150 340 172 358 200 362C228 358 250 340 270 292C250 306 226 314 200 314C174 314 150 306 130 292Z',
        '#8f989c',
      ) +
      shape(
        'M206 314C226 312 250 306 270 292C250 340 228 358 206 361Z',
        '#2a3034',
        'opacity=".45"',
      ) +
      line('M140 302C158 340 176 352 200 356', '#e6ecee', 3, 'opacity=".7"') +
      line('M130 292C150 340 172 358 200 362C228 358 250 340 270 292', BRASS, 3.5) +
      shape('M290 300L330 330L120 570H50Z', '#8a3324') +
      shape('M318 322L330 330L120 570H94Z', '#2a0c06', 'opacity=".4"') +
      line('M300 312L70 566M310 318L92 566', '#4a1c14', 2, 'opacity=".6"'),
    beards: [goatee, mustached(6), full(-12, -6)],
    behind: (hair) => longHair(hair, 10),
    held: sword,
    extra: { hasScar: true, browTilt: 2, browWidth: 7 },
  },
  steward: {
    coats: ['#5b4a34', '#44503f', '#4a4652'],
    wide: -6,
    greys: 1,
    hats: [beret('#2f3a34'), beret('#3a2a20'), coif('#33302a')],
    collar: () => ruff(),
    front: () => buttons('#c9b27a', 6),
    beards: [goatee, mustached(2), full(-10, -6)],
    behind: (hair) => locks(hair, -10),
    held: quillAndLedger,
    extra: { lid: 4, smirk: 2 },
  },
  captain: {
    coats: ['#4a3a4a', '#2f4650', '#5c3a28'],
    wide: 8,
    greys: 1,
    hats: [
      broadHat('#3a3430', '#b08a3e'),
      broadHat('#2a2624', '#8a3324', '#d8cba8'),
      broadHat('#4a3a28', '#5c6233'),
    ],
    collar: () => flatCollar(),
    front: () => lapels('#6b5a34') + buttons(BRASS, 6),
    beards: [full(-8, -4), full(6, 0), goatee],
    behind: (hair) => longHair(hair, -6),
    held: spyglass,
    extra: { lid: 2, gaze: 2 },
  },
} as const satisfies Record<Post, Trade>

const TURBAN_WRAPS = ['#eee3cb', '#e0cfa8', '#d8c8b0'] as const
const HEADCLOTHS = ['#7a3d28', '#5c6233', '#8a5a2c', '#4a4a5a'] as const
const ROBES = ['#24303e', '#3a3428', '#4a2c22'] as const
const SASHES = ['#7a3324', '#9a7436', '#5c6233'] as const

/** Hat, collar and coat front as worn outside Europe; the trade still shows in the hands. */
const localDress = (origin: Origin, key: number): Partial<FigureLook> => {
  const sashed = () => sash(pick(SASHES, key >>> 4))
  switch (origin) {
    case 'levant':
      return {
        top: turban(pick(TURBAN_WRAPS, key >>> 2), '#8f3425'),
        collar: scarf('#b98a3e'),
        front: () => lapels('#8a5a2c') + buttons(BRASS, 6),
      }
    case 'india':
      return {
        top: turban(pick(['#c98f3e', '#a8583a', '#e0cfa8'], key >>> 2), '#c98f3e'),
        collar: crossedRobe('#efe6d0', '#d8c8a4'),
        front: sashed,
      }
    case 'malay':
      return {
        top: bandana(pick(HEADCLOTHS, key >>> 2), '#e0c48a'),
        collar: crossedRobe('#d8c8a4', '#5a3a28'),
        front: sashed,
      }
    case 'china':
      return {
        top: coif('#1c1816'),
        collar: crossedRobe('#efe6d0', pick(ROBES, key >>> 2)),
        front: sashed,
      }
    case 'japan':
      return {
        top: topknot,
        collar: crossedRobe('#e6dcc6', pick(ROBES, key >>> 2)),
        front: sashed,
      }
    default:
      return {}
  }
}

const localBeard = (origin: Origin, hair: string, key: number): Part | undefined => {
  switch (origin) {
    case 'levant':
      return pick([fullBeard(hair, 10), fullBeard(hair, -4), goatee(hair)], key)
    case 'china':
    case 'japan':
    case 'malay':
      return pick<Part | undefined>([whiskers(hair), undefined], key)
    default:
      return pick<Part>([() => moustache(hair, 6), fullBeard(hair, -6)], key)
  }
}

/** How this person looks: post, name and port settle it, so the same man always looks the same. */
export const lookOf = (post: Post, name: string, portId: PortId): FigureLook => {
  const trade: Trade = TRADES[post]
  const key = keyOf(name + post)
  const origin = originOf(name, portId)
  const isOld = key % 4 < trade.greys
  const skin = pick<string>(SKINS[origin], key >>> 3)
  const hair = isOld ? pick(GREYS, key >>> 5) : pick<string>(HAIRS[origin], key >>> 5)
  const coat = pick(trade.coats, key >>> 7)
  const common: FigureLook = {
    ...trade.extra,
    skin,
    hair,
    browColor: isOld ? darker(hair, 0.25) : hair,
    coat,
    iris: isEuropean(origin) ? pick(LIGHT_EYES, key >>> 9) : pick(DARK_EYES, key >>> 9),
    wide: trade.wide,
    neck: trade.neck ?? 0,
    isOld,
    props: () => trade.held(coat, skin),
  }
  if (!isEuropean(origin))
    return {
      ...common,
      ...localDress(origin, key),
      beard: localBeard(origin, hair, key >>> 11),
      // An apron or a gorget says more about the trade than a robe does.
      ...(post === 'cook' && { front: () => trade.front(coat), collar: trade.collar(skin) }),
    }
  return {
    ...common,
    behind: trade.behind(hair),
    top: pick(trade.hats, key >>> 13),
    collar: trade.collar(skin),
    front: () => trade.front(coat),
    beard: pick(trade.beards, key >>> 11)(hair),
  }
}

const SAILOR_COATS = [
  '#4a5a62',
  '#6e4a2c',
  '#5f6a45',
  '#7a3a28',
  '#3f4a4e',
  '#8a6a42',
  '#544638',
] as const
const SAILOR_HATS = [
  bandana('#8f3425', '#e8d3a0'),
  knitCap('#3f5560', '#5a727c'),
  bandana('#5f6a45'),
  broadHat('#4a3a2a', '#2e2218'),
  knitCap('#7a3a28', '#94503a'),
  bandana('#b08a4a', '#5a3a1c'),
  knitCap('#54503f', '#6e6a54'),
] as const

const sailorBeard = (hair: string, key: number): Part | undefined =>
  pick<Part | undefined>(
    [
      fullBeard(hair),
      () => moustache(hair),
      undefined,
      fullBeard(hair, -8, -4),
      goatee(hair),
      undefined,
      fullBeard(hair, 8, 2),
    ],
    key,
  )

/** The `index`-th common sailor of a port's crowd: neighbours never look alike. */
export const sailorLook = (portId: PortId, index: number): FigureLook => {
  const home = crowdOf(portId)
  // Ships bring men from everywhere: every third one is a stranger.
  const origin: Origin = index % 3 === 2 ? (isEuropean(home) ? 'levant' : 'south') : home
  const skin = pick<string>(SKINS[origin], index * 5 + 1)
  const hair = index % 5 === 3 ? pick(GREYS, index) : pick<string>(HAIRS[origin], index * 7)
  const coat = pick(SAILOR_COATS, index * 3)
  const isLocalDress = !isEuropean(home) && origin === home
  return {
    skin,
    hair,
    coat,
    iris: isEuropean(origin) ? pick(LIGHT_EYES, index) : pick(DARK_EYES, index),
    wide: pick([8, 0, -8, 12, 2, -4], index),
    neck: pick([6, 2, 0, 8], index),
    isOld: index % 5 === 3,
    hasStubble: index % 7 === 2 || index % 7 === 5,
    hasEarring: index % 3 === 0,
    hasScar: index % 6 === 4,
    smirk: index % 4 === 1 ? 4 : 0,
    browTilt: pick([0, 2, -3, 1], index),
    lid: pick([0, 2, 0, 3], index),
    gaze: pick([0, -1, 1, 0, -2], index),
    top: pick(SAILOR_HATS, index),
    collar: index % 3 === 2 ? scarf('#8a5a2c') : openShirt(index % 2 ? '#d4c5a2' : '#ded1b2', skin),
    front: () =>
      index % 3 === 2
        ? buttons('#b8975a', 6)
        : line('M108 292L150 420L158 570M292 292L250 420L242 570', darker(coat, 0.5), 3),
    beard: sailorBeard(hair, index),
    ...(isLocalDress && {
      top: localDress(home, index * 5).top,
      beard: localBeard(home, hair, index),
    }),
  }
}

const BOATSWAIN_SKIN = '#b97a52'

/** The player's own boatswain, who speaks for the sailors. */
export const BOATSWAIN: FigureLook = {
  skin: BOATSWAIN_SKIN,
  hair: '#5c2c18',
  coat: '#4c5a3a',
  iris: '#3f4d3a',
  wide: 16,
  neck: 12,
  hasScar: true,
  hasEarring: true,
  browWidth: 9,
  browTilt: 3,
  top: bandana('#8f3425', '#e8d3a0'),
  collar: openShirt('#e0d4b6', BOATSWAIN_SKIN),
  beard: fullBeard('#6b351d', -2, 6),
  front: () =>
    shape('M108 292L150 420L158 570H40V300Z', '#4c5a3a') +
    shape('M292 292L250 420L242 570H360V300Z', '#39452b') +
    line('M108 292L150 420L158 570M292 292L250 420L242 570', '#262f1c', 3),
  props: () => foldedArms('#4c5a3a', BOATSWAIN_SKIN),
}

const CHANDLER_SKIN = '#dcab86'

/** The ship chandler behind the yard's counter, in a leather apron. */
export const CHANDLER: FigureLook = {
  skin: CHANDLER_SKIN,
  hair: '#8d8375',
  coat: '#4a5a62',
  iris: '#4d6b72',
  wide: 14,
  neck: 6,
  isOld: true,
  smirk: 4,
  top: knitCap('#7a4a22', '#94602f'),
  collar: openShirt('#e0d4b6', CHANDLER_SKIN),
  beard: () => moustache('#8d8375'),
  front: () =>
    shape('M132 330H268L290 570H110Z', '#8a5a34') +
    line('M132 330L150 288M268 330L250 288', '#5a3a1c', 7) +
    line('M132 330H268', '#5a3a1c', 4),
  props: () => foldedArms('#4a5a62', CHANDLER_SKIN),
}

const SHIPWRIGHT_SKIN = '#c98f66'

/** The master shipwright of the dry dock. */
export const SHIPWRIGHT: FigureLook = {
  skin: SHIPWRIGHT_SKIN,
  hair: '#6e5a40',
  coat: '#6a5a42',
  iris: '#52654e',
  wide: 18,
  neck: 12,
  hasStubble: true,
  smirk: 3,
  top: knitCap('#5c6233', '#747a44'),
  collar: openShirt('#d8caa6', SHIPWRIGHT_SKIN),
  beard: () => moustache('#6e5a40', 4),
  front: () =>
    shape('M132 340H268L290 570H110Z', '#7a4a26') +
    line('M132 340L150 288M268 340L250 288', '#4a2a14', 7) +
    line('M132 340H268', '#4a2a14', 4),
  props: () => malletAndPlank('#6a5a42', SHIPWRIGHT_SKIN),
}

const KEEPER_COATS = ['#6e4a2c', '#4a5a46', '#5a4636', '#4a5a62', '#6a3a2a'] as const
const KEEPER_HATS = [
  knitCap('#5c6233', '#747a44'),
  beret('#3a2a20'),
  coif('#4a3a2a'),
  knitCap('#7a4a22', '#94602f'),
  bandana('#8a5a3a', '#e0cfa8'),
] as const
const APRONS = ['#d8cba8', '#8a5a34', '#c4b48c', '#6e6a4e'] as const

const apron = (color: string): string =>
  shape('M132 330H268L290 570H110Z', color) +
  line('M132 330L150 288M268 330L250 288', darker(color, 0.35), 7) +
  line('M132 330H268', darker(color, 0.35), 4)

/** The man who keeps a port's tavern: dressed as his town dresses, in an apron, arms folded. */
export const keeperLook = (name: string, portId: PortId): FigureLook => {
  const key = keyOf(name)
  const origin = crowdOf(portId)
  const isLocal = !isEuropean(origin)
  const isOld = key % 3 === 0
  const skin = pick<string>(SKINS[origin], key >>> 3)
  const hair = isOld ? pick(GREYS, key >>> 5) : pick<string>(HAIRS[origin], key >>> 5)
  const coat = pick(KEEPER_COATS, key >>> 7)
  return {
    skin,
    hair,
    browColor: isOld ? darker(hair, 0.25) : hair,
    coat,
    iris: isLocal ? pick(DARK_EYES, key >>> 9) : pick(LIGHT_EYES, key >>> 9),
    wide: pick([14, 8, 20], key >>> 2),
    neck: 8,
    isOld,
    smirk: 4,
    top: pick(KEEPER_HATS, key >>> 4),
    // A neckerchief leaves the apron in sight, an open shirt would cover it.
    collar: scarf(pick(SASHES, key >>> 8)),
    beard: pick([full(-6), mustached(4), full(4, 2)], key >>> 6)(hair),
    ...(isLocal && { ...localDress(origin, key), beard: localBeard(origin, hair, key >>> 6) }),
    front: () => apron(pick(APRONS, key >>> 1)),
    props: () => foldedArms(coat, skin),
  }
}

/** The old pilot of the bar, still with his chart, and the old diver whom the sea has bent. */
export const pilotLook = (portId: PortId): FigureLook => ({
  ...lookOf('navigator', 'Старий лоцман', portId),
  hair: '#a9a59c',
  browColor: '#8d8375',
  beard: fullBeard('#a9a59c', 10),
  isOld: true,
})

export const diverLook = (portId: PortId): FigureLook => ({
  ...sailorLook(portId, 3),
  hair: '#a9a59c',
  browColor: '#8d8375',
  beard: fullBeard('#a9a59c', -4),
  isOld: true,
  hasEarring: true,
})

/** A knotted bundle carried on the back: all a traveller has. */
const bundle = (cloth: string): string =>
  '<g transform="translate(20 70)">' +
  shape('M262 262C268 196 330 168 366 206C396 240 388 318 340 338C296 350 258 318 262 262Z', cloth) +
  shape('M340 190C392 214 396 312 340 338C312 344 292 338 278 324C344 316 366 250 340 190Z', '#120a06', 'opacity=".3"') +
  shape('M306 190C290 160 318 150 326 176C344 154 366 172 344 196Z', darker(cloth, 0.15)) +
  line('M322 196C296 220 282 254 284 300M330 198C348 226 354 262 344 306', darker(cloth, 0.4), 2.4, 'opacity=".6"') +
  '</g>'

/** The strap that holds it, across the chest. */
const strap = (): string => line('M292 296L96 500', '#4a2f1a', 15) + line('M290 294L94 498', '#7a5230', 6, 'opacity=".7"')

/** Mixes a number well, so that parties numbered one after another do not look alike. */
const stirred = (key: number): number => {
  const once = Math.imul(key ^ (key >>> 15), 0x2c1b3c6d)
  return (once ^ (once >>> 13)) >>> 0
}

const TRAVEL_COATS = ['#6a5a42', '#5a6256', '#74503a', '#4f4a52', '#7a6a4c', '#5c4636', '#566068'] as const
const BUNDLES = ['#b59a6a', '#8f7a58', '#a4684a', '#7f8566', '#c4ad82'] as const
const TRAVEL_HATS = [
  broadHat('#4a3a2a', '#2e2218'),
  coif('#d8ccb0'),
  bandana('#8a7a5a'),
  beret('#4a3a34'),
  knitCap('#6a6248', '#837a5c'),
  broadHat('#5a5242', '#7a5a34'),
] as const

/** The `index`-th of a party of travellers met in a port: plain clothes, no sea about them. */
export const travellerLook = (portId: PortId, party: string, index: number): FigureLook => {
  const key = stirred(keyOf(`${party}/${index}`))
  const origin = crowdOf(portId)
  const isLocal = !isEuropean(origin)
  // Every other one after the first is a woman in a kerchief.
  const isWoman = index % 2 === 1
  const isOld = !isWoman && key % 3 === 0
  const skin = pick<string>(SKINS[origin], key >>> 3)
  const hair = isOld ? pick(GREYS, key >>> 5) : pick<string>(HAIRS[origin], key >>> 5)
  const coat = pick(TRAVEL_COATS, key >>> 7)
  const common: FigureLook = {
    skin,
    hair,
    coat,
    browColor: isOld ? darker(hair, 0.25) : hair,
    iris: isLocal ? pick(DARK_EYES, key >>> 9) : pick(LIGHT_EYES, key >>> 9),
    wide: isWoman ? -14 : pick([4, -6, 10], key >>> 2),
    neck: isWoman ? -6 : 0,
    isOld,
    browWidth: isWoman ? 4 : 6,
    collar: isWoman ? scarf(pick(SASHES, key >>> 8)) : flatCollar('#ddd0b2'),
    front: () => buttons('#8a744c', 5) + (index === 0 ? strap() : ''),
    ...(index === 0 && { behind: () => bundle(pick(BUNDLES, key >>> 6)) }),
  }
  if (isWoman) return { ...common, behind: longHair(hair, -14), top: coif(pick(TURBAN_WRAPS, key >>> 4)) }
  return {
    ...common,
    top: pick(TRAVEL_HATS, key >>> 4),
    beard: pick([full(-8, -4), mustached(2), full(6, 0)], key >>> 6)(hair),
    ...(isLocal && { ...localDress(origin, key), beard: localBeard(origin, hair, key >>> 6) }),
  }
}
