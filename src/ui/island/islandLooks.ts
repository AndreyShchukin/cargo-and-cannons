import type { ResidentId } from '../../data/village.ts'
import type { FolkId } from './ending/endingText.ts'
import {
  bandana,
  beret,
  broadHat,
  buttons,
  coif,
  flatCollar,
  fullBeard,
  goatee,
  knitCap,
  locks,
  longHair,
  openShirt,
  ruff,
  scarf,
  turban,
  type FigureLook,
} from '../people/figure.ts'

/** Ilse the midwife, who keeps the camp's grain and its secret. */
export const ILSE_LOOK: FigureLook = {
  skin: '#dcab86',
  hair: '#7d6a55',
  coat: '#4d5a5c',
  iris: '#4d6b72',
  wide: -12,
  neck: -6,
  isOld: true,
  lid: 2,
  browTilt: -2,
  browWidth: 4,
  behind: longHair('#7d6a55', 0),
  collar: flatCollar('#ddd0b0'),
  front: scarf('#8a5a44'),
  top: coif('#e6dcc4'),
}

/** Tomé the shipwright. */
const TOME_LOOK: FigureLook = {
  skin: '#c98f66',
  hair: '#4a2f1c',
  coat: '#6b4f34',
  iris: '#3a2616',
  wide: 14,
  neck: 6,
  browWidth: 7,
  collar: openShirt('#d9ccae', '#c98f66'),
  beard: fullBeard('#4a2f1c', 0, 0),
  top: knitCap('#5a5a46', '#6e6e56'),
}

/** Beatriz, once a nun. */
const BEATRIS_LOOK: FigureLook = {
  skin: '#d6a07a',
  hair: '#33211a',
  coat: '#4a4250',
  iris: '#43301c',
  wide: -14,
  neck: -6,
  browWidth: 4,
  behind: longHair('#33211a', 6),
  collar: flatCollar('#e6dcc4'),
  top: coif('#4f4657'),
}

/** Yusuf, the pilot from Alexandria. */
const YUSUF_LOOK: FigureLook = {
  skin: '#a9744c',
  hair: '#2a1c14',
  coat: '#5f6a42',
  iris: '#20140e',
  lid: 2,
  browWidth: 6,
  collar: scarf('#b08a3e'),
  beard: fullBeard('#2a1c14', -8, -4),
  top: turban('#ddd0b0', '#8a5a44'),
}

/** Crooked Pieter, who once sailed with Kruk. */
export const PIETER_LOOK: FigureLook = {
  skin: '#c58a62',
  hair: '#7a4a28',
  coat: '#4a5358',
  iris: '#4a5a5c',
  wide: 10,
  neck: 4,
  isOld: true,
  lid: 2,
  browTilt: 3,
  browWidth: 7,
  collar: openShirt('#cfc2a4', '#c58a62'),
  beard: fullBeard('#7a4a28', -4, -2),
  top: knitCap('#7a3f30', '#8f5140'),
}

/** Marten Kruk, captain of the «Widow's Lot». */
export const KRUK_LOOK: FigureLook = {
  skin: '#cf9a74',
  hair: '#1f1815',
  coat: '#2e2a30',
  iris: '#2a2018',
  wide: 0,
  neck: 2,
  lid: 3,
  browTilt: 4,
  browWidth: 7,
  behind: longHair('#1f1815', 10),
  collar: flatCollar('#b9a988'),
  beard: fullBeard('#1f1815', -14, -6),
  top: broadHat('#2b2526', '#7a3f30'),
}

/** Don Enrique Saldana, the king's cartographer. */
export const ENRIQUE_LOOK: FigureLook = {
  skin: '#d3a27c',
  hair: '#8d8880',
  browColor: '#6d6860',
  coat: '#33302f',
  iris: '#4a4a3a',
  wide: -6,
  isOld: true,
  lid: 2,
  browTilt: -1,
  browWidth: 5,
  collar: ruff(),
  beard: goatee('#9a958c'),
  front: () => buttons('#b8975a', 6),
  top: beret('#2b2728'),
}

/** Nino, ten years old when it all began, who rings the bell. */
const NINO_LOOK: FigureLook = {
  skin: '#d3a077',
  hair: '#4d321e',
  coat: '#7c6a45',
  iris: '#3f2c1a',
  wide: -30,
  neck: -14,
  browWidth: 4,
  browTilt: -2,
  smirk: 3,
  behind: locks('#4d321e', -14),
  collar: openShirt('#e0d3b4', '#d3a077'),
  top: bandana('#8a5a44'),
}

export const RESIDENT_LOOKS: Record<ResidentId, FigureLook> = {
  ilse: ILSE_LOOK,
  tome: TOME_LOOK,
  beatris: BEATRIS_LOOK,
  yusuf: YUSUF_LOOK,
}

/** Everybody the city's epilogue tells of. */
export const FOLK_LOOKS: Record<FolkId, FigureLook> = {
  ...RESIDENT_LOOKS,
  pieter: PIETER_LOOK,
  nino: NINO_LOOK,
}
