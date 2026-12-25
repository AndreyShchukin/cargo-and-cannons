import type { PaintedPortId } from './sceneStandIns.ts'
import type { PlaceId } from './PortScene.tsx'

/** The scene pictures are drawn on this stage, in pixels. */
export const SCENE_WIDTH = 1112
export const SCENE_HEIGHT = 552

/**
 * Where a place can be clicked in a port's picture, in stage pixels. The name ribbon hangs
 * at the top centre of the box unless `tag` moves it: x as a share of the box width, y down from its top.
 */
export type SceneSpot = {
  x: number
  y: number
  w: number
  h: number
  tag?: { x: number; y: number }
}

/** Taken from the port boards in Claude Design (canvas page "Вхід у порт"). */
export const SCENE_SPOTS = {
  lisbon: {
    tavern: { x: 57.3, y: 168, w: 107.7, h: 232 },
    market: { x: 239, y: 180, w: 208.6, h: 220 },
    bank: { x: 447.7, y: 144, w: 125.6, h: 256 },
    workshops: { x: 573.3, y: 186, w: 141.3, h: 214 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  seville: {
    tavern: { x: 57.5, y: 174, w: 108, h: 226 },
    market: { x: 237.4, y: 182, w: 209.2, h: 218 },
    bank: { x: 446.6, y: 200, w: 123.7, h: 200 },
    workshops: { x: 570.3, y: 158, w: 141.7, h: 242 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  madeira: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay: the town in front is the same, the island behind is Terceira. */
  angra: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, under the dry hills of Santiago. */
  ribeiraGrande: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Lisbon's quay, below the castle of São Jorge da Mina. */
  elmina: {
    tavern: { x: 57.3, y: 168, w: 107.7, h: 232 },
    market: { x: 239, y: 180, w: 208.6, h: 220 },
    bank: { x: 447.7, y: 144, w: 125.6, h: 256 },
    workshops: { x: 573.3, y: 186, w: 141.3, h: 214 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, the town in Havana's colours, El Morro across the harbour mouth. */
  havana: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, the dunes and San Juan de Ulúa below the snows of Orizaba. */
  veracruz: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, the walls and La Popa's convent behind. */
  cartagena: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Lisbon's quay, the upper town along the escarpment. */
  salvador: {
    tavern: { x: 57.3, y: 168, w: 107.7, h: 232 },
    market: { x: 239, y: 180, w: 208.6, h: 220 },
    bank: { x: 447.7, y: 144, w: 125.6, h: 256 },
    workshops: { x: 573.3, y: 186, w: 141.3, h: 214 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Lisbon's quay, Olinda's churches on their hill to the north. */
  recife: {
    tavern: { x: 57.3, y: 168, w: 107.7, h: 232 },
    market: { x: 239, y: 180, w: 208.6, h: 220 },
    bank: { x: 447.7, y: 144, w: 125.6, h: 256 },
    workshops: { x: 573.3, y: 186, w: 141.3, h: 214 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  genoa: {
    tavern: { x: 58, y: 106, w: 106.5, h: 294 },
    market: { x: 234.8, y: 170, w: 208.6, h: 230 },
    bank: { x: 443.4, y: 142, w: 127, h: 258 },
    workshops: { x: 570.4, y: 100, w: 142.8, h: 300 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  venice: {
    tavern: { x: 57.8, y: 174, w: 106.3, h: 226 },
    market: { x: 236.5, y: 196, w: 208, h: 204 },
    bank: { x: 444.5, y: 162, w: 126.6, h: 238 },
    workshops: { x: 571.1, y: 204, w: 142.4, h: 196 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  marseille: {
    tavern: { x: 57.7, y: 174, w: 108.2, h: 226 },
    market: { x: 238.1, y: 236, w: 207.5, h: 164, tag: { x: 0.5, y: 4 } },
    bank: { x: 445.6, y: 198, w: 124, h: 202 },
    workshops: { x: 569.6, y: 156, w: 142.1, h: 244 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  london: {
    tavern: { x: 56.4, y: 102.5, w: 107.7, h: 297.5 },
    market: { x: 237.4, y: 164, w: 201.6, h: 236 },
    bank: { x: 439, y: 156, w: 126, h: 244 },
    workshops: { x: 565, y: 54, w: 144.3, h: 346 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  antwerp: {
    tavern: { x: 58.5, y: 116.6, w: 102.8, h: 283.4 },
    market: { x: 232.2, y: 102, w: 207.9, h: 298 },
    bank: { x: 440.1, y: 160, w: 125.7, h: 240 },
    workshops: { x: 565.8, y: 40, w: 146.2, h: 360 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  amsterdam: {
    tavern: { x: 56.3, y: 100.3, w: 99.4, h: 299.7 },
    market: { x: 226.6, y: 100, w: 208.2, h: 300 },
    bank: { x: 434.8, y: 86, w: 130.1, h: 314 },
    workshops: { x: 565, y: 44, w: 146.7, h: 356 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  lubeck: {
    tavern: { x: 55.7, y: 96.5, w: 104.3, h: 303.5 },
    market: { x: 234.8, y: 104, w: 208.6, h: 296 },
    bank: { x: 443.4, y: 95.1, w: 117.9, h: 304.9 },
    workshops: { x: 561.3, y: 46.5, w: 149.6, h: 353.5 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  gdansk: {
    tavern: { x: 58.9, y: 113.5, w: 101.1, h: 286.5 },
    market: { x: 233.5, y: 104, w: 206.7, h: 296 },
    bank: { x: 440.2, y: 80, w: 124, h: 320 },
    workshops: { x: 564.3, y: 38, w: 147, h: 362 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  bergen: {
    tavern: { x: 57.7, y: 97.5, w: 105, h: 302.5 },
    market: { x: 237.4, y: 92.5, w: 198.4, h: 307.5 },
    bank: { x: 435.8, y: 134.5, w: 121.4, h: 265.5 },
    workshops: { x: 557.2, y: 56.5, w: 149.4, h: 343.5 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  istanbul: {
    tavern: { x: 57.7, y: 174, w: 108.2, h: 226 },
    market: { x: 238.1, y: 226, w: 207.5, h: 174, tag: { x: 0.5, y: 22 } },
    bank: { x: 445.6, y: 206, w: 124, h: 194 },
    workshops: { x: 569.6, y: 164, w: 142.1, h: 236 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  alexandria: {
    tavern: { x: 57.7, y: 210, w: 108.2, h: 190 },
    market: { x: 238.1, y: 190, w: 207.5, h: 210 },
    bank: { x: 445.6, y: 242, w: 124, h: 158 },
    workshops: { x: 569.6, y: 200, w: 142.1, h: 200 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Alexandria's quay, whitewashed, under the minaret of al-Shadhili and the Yemeni hills. */
  mocha: {
    tavern: { x: 57.7, y: 210, w: 108.2, h: 190 },
    market: { x: 238.1, y: 190, w: 207.5, h: 210 },
    bank: { x: 445.6, y: 242, w: 124, h: 158 },
    workshops: { x: 569.6, y: 200, w: 142.1, h: 200 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Alexandria's quay, the Portuguese fortress on the red hills of the island. */
  hormuz: {
    tavern: { x: 57.7, y: 210, w: 108.2, h: 190 },
    market: { x: 238.1, y: 190, w: 207.5, h: 210 },
    bank: { x: 445.6, y: 242, w: 124, h: 158 },
    workshops: { x: 569.6, y: 200, w: 142.1, h: 200 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Alexandria's quay in sandstone, the castle, a mosque and a temple spire behind. */
  surat: {
    tavern: { x: 57.7, y: 210, w: 108.2, h: 190 },
    market: { x: 238.1, y: 190, w: 207.5, h: 210 },
    bank: { x: 445.6, y: 242, w: 124, h: 158 },
    workshops: { x: 569.6, y: 200, w: 142.1, h: 200 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Lisbon's quay, Bom Jesus and the Sé among the palms. */
  goa: {
    tavern: { x: 57.3, y: 168, w: 107.7, h: 232 },
    market: { x: 239, y: 180, w: 208.6, h: 220 },
    bank: { x: 447.7, y: 144, w: 125.6, h: 256 },
    workshops: { x: 573.3, y: 186, w: 141.3, h: 214 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Lisbon's quay, baobabs and the fort of São Sebastião. */
  mozambique: {
    tavern: { x: 57.3, y: 168, w: 107.7, h: 232 },
    market: { x: 239, y: 180, w: 208.6, h: 220 },
    bank: { x: 447.7, y: 144, w: 125.6, h: 256 },
    workshops: { x: 573.3, y: 186, w: 141.3, h: 214 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, palm groves and the Chinese nets of the lagoon. */
  cochin: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, the fort and Adam's Peak inland. */
  colombo: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, St Paul's hill with A Famosa round its foot. */
  malacca: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, the Great Mosque's stacked roofs and a smoking volcano. */
  bantam: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, clove-grown hills and the Portuguese fort. */
  ambon: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Lisbon's quay, São Paulo on its stairs, Guia fort and a pagoda. */
  macao: {
    tavern: { x: 57.3, y: 168, w: 107.7, h: 232 },
    market: { x: 239, y: 180, w: 208.6, h: 220 },
    bank: { x: 447.7, y: 144, w: 125.6, h: 256 },
    workshops: { x: 573.3, y: 186, w: 141.3, h: 214 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Lisbon's quay, pine-clad hills, the Jesuit church and a castle keep. */
  nagasaki: {
    tavern: { x: 57.3, y: 168, w: 107.7, h: 232 },
    market: { x: 239, y: 180, w: 208.6, h: 220 },
    bank: { x: 447.7, y: 144, w: 125.6, h: 256 },
    workshops: { x: 573.3, y: 186, w: 141.3, h: 214 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, the walls of Intramuros, San Agustín and Fort Santiago. */
  manila: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
  /** Drawn on Madeira's quay, dry hills round the bay and the battery on the point. */
  acapulco: {
    tavern: { x: 57.7, y: 182, w: 108.2, h: 218 },
    market: { x: 238.1, y: 208, w: 207.5, h: 192 },
    bank: { x: 445.6, y: 166, w: 124, h: 234 },
    workshops: { x: 569.6, y: 208, w: 142.1, h: 192 },
    shipyard: { x: 864, y: 174, w: 248, h: 296 },
    harbour: { x: 120, y: 412, w: 330, h: 128, tag: { x: 0.42, y: 98 } },
  },
} as const satisfies Record<PaintedPortId, Record<PlaceId, SceneSpot>>

const SHIP_GROUP = '<g class="pa-b pa-b-harbour">'

/** A whole group cut out of a picture's markup, from its opening tag to the matching closing one. */
export const groupOf = (art: string, opening: string): string => {
  const start = art.indexOf(opening)
  if (start < 0) return ''
  let depth = 0
  for (const tag of art.slice(start).matchAll(/<g\b|<\/g>/g)) {
    depth += tag[0] === '</g>' ? -1 : 1
    if (depth === 0) {
      return art.slice(start, start + (tag.index ?? 0) + tag[0].length).replace(/ id="[^"]*"/g, '')
    }
  }
  return ''
}

/**
 * The player's ship cut out of the picture, to be laid again over the people on the quay: it lies
 * in the water nearer to the viewer, so its masts and rigging pass in front of the walkers.
 */
export const shipOf = (art: string): string => groupOf(art, SHIP_GROUP)
