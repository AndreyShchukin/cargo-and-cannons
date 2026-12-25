import type { ResidentId } from '../../data/village.ts'
import {
  coif,
  flatCollar,
  fullBeard,
  knitCap,
  longHair,
  openShirt,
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

export const RESIDENT_LOOKS: Record<ResidentId, FigureLook> = {
  ilse: ILSE_LOOK,
  tome: TOME_LOOK,
  beatris: BEATRIS_LOOK,
  yusuf: YUSUF_LOOK,
}
