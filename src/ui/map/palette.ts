/** Inks and paper of the old-map style; the relief base itself is a pre-rendered image. */
export const MAP_INK = {
  /** Coastlines, frame, most text. */
  brown: '#5a3c20',
  /** Routes and the selected port. */
  red: '#9a3412',
  /** The port the ship is in. */
  gold: '#b7791f',
  /** Halo behind text so it stays readable over relief. */
  paper: '#f1e4c3',
  sea: '#bfc3ab',
} as const
