import { coif, longHair, flatCollar, scarf, type FigureLook } from '../people/figure.ts'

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
