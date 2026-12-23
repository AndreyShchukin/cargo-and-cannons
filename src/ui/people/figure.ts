// Hand-drawn people: every helper and sailor is put together from these parts,
// so a tavern can seat many different faces without a picture file for each.

const channels = (color: string): number[] =>
  [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16))

const blend = (from: string, to: string, share: number): string => {
  const target = channels(to)
  return `#${channels(from)
    .map((value, i) => Math.round(value + ((target[i] ?? 0) - value) * share))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`
}

export const darker = (color: string, share = 0.3): string => blend(color, '#1a0e08', share)
export const lighter = (color: string, share = 0.25): string => blend(color, '#fff0cc', share)

export const shape = (d: string, fill: string, extra = ''): string =>
  `<path d="${d}" fill="${fill}" ${extra}/>`

export const line = (d: string, color: string, width = 2, extra = ''): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`

export const oval = (
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  extra = '',
): string => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`

const grad = (id: string, from: string, to: string): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`

/** One drawn part, laid over the ones before it. */
export type Part = () => string

export type FigureLook = {
  skin: string
  hair: string
  browColor?: string
  coat: string
  iris: string
  /** How far the shoulders and the neck stand out from the common build, in canvas units. */
  wide?: number
  neck?: number
  isOld?: boolean
  hasStubble?: boolean
  hasEarring?: boolean
  hasScar?: boolean
  /** Lowered lids, a sidelong look, slanted brows, a crooked smile: the face's temper. */
  lid?: number
  gaze?: number
  browTilt?: number
  browWidth?: number
  smirk?: number
  /** Hair behind the head, then clothes, beard, hat and what the hands hold. */
  behind?: Part | undefined
  front?: Part
  collar?: Part
  beard?: Part | undefined
  glasses?: string
  top?: Part | undefined
  props?: Part
  /** Drawn without blurs, for small pictures. */
  isSmall?: boolean
}

export type Grip = { flip?: 1 | -1; rot?: number }

const FACE =
  'M148 150C146 112 168 90 200 90C232 90 254 112 252 150C253 182 246 208 228 228C214 242 186 242 172 228C154 208 147 182 148 150Z'

/** A fist, its knuckles toward the viewer. */
export const hand = (
  x: number,
  y: number,
  skin: string,
  { flip = 1, rot = 0 }: Grip = {},
): string => {
  const d = darker(skin, 0.3)
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${flip} 1)">
 ${shape('M-24 -16C-26 6 -24 22 -18 34H20C27 20 28 2 25 -14C14 -26 -14 -26 -24 -16Z', skin)}
 ${shape('M8 -22C24 -18 30 0 20 34H8C18 14 18 -4 8 -22Z', d, 'opacity=".45"')}
 ${[-17, -6, 5, 16]
   .map(
     (a, i) =>
       `<rect x="${a - 6.5}" y="${-22 + (i == 0 || i == 3 ? 3 : 0)}" width="12" height="27" rx="6" fill="${i == 3 ? blend(skin, d, 0.4) : lighter(skin, 0.08)}"/>` +
       line(`M${a + 5.5} -14V3`, d, 1.6, 'opacity=".7"'),
   )
   .join('')}
 ${shape('M-27 0C-30 -8 -22 -13 -14 -7L6 3C12 7 9 15 1 14L-18 13C-25 11 -26 6 -27 0Z', lighter(skin, 0.12))}${line('M-18 13L1 14C7 14 10 8 6 3', d, 1.8, 'opacity=".7"')}
 </g>`
}

const eye = (x: number, o: FigureLook): string => {
  const lid = o.lid ?? 0
  const iris = o.iris
  return `
 ${shape(`M${x - 13} 164Q${x} ${151 + lid} ${x + 13} 164Q${x} 173 ${x - 13} 164Z`, '#f3e9d6')}
 <circle cx="${x + 1 + (o.gaze ?? 0)}" cy="${163 + lid * 0.3}" r="5.6" fill="${iris}"/><circle cx="${x + 1 + (o.gaze ?? 0)}" cy="${163 + lid * 0.3}" r="2.7" fill="#140c08"/><circle cx="${x - 1 + (o.gaze ?? 0)}" cy="160.6" r="1.5" fill="#fff"/>
 ${line(`M${x - 14} 165Q${x} ${150 + lid} ${x + 14} 164`, '#2a1810', 3)}${line(`M${x - 10} 172Q${x} 177 ${x + 11} 171`, darker(o.skin, 0.35), 1.5, 'opacity=".6"')}`
}

const brow = (x: number, color: string, o: FigureLook): string => {
  const m = x < 200 ? -1 : 1
  const t = o.browTilt ?? 0
  const w = o.browWidth ?? 6
  return shape(
    `M${x - m * 15} ${150 + t}Q${x} ${138 - t * 0.3} ${x + m * 18} ${148 - t}Q${x + m * 2} ${145 - t * 0.2 + w * 0.35} ${x - m * 15} ${150 + t + w}Z`,
    color,
  )
}

/**
 * A person from the waist up on a 400 by 560 canvas, lit from the left, as SVG markup.
 * `id` keeps the picture's gradients apart from other people's on the same page.
 */
export const figure = (id: string, o: FigureLook): string => {
  const sk = o.skin
  const hair = o.hair
  const sd = darker(sk, 0.35)
  const w = o.wide ?? 0
  const c = o.coat
  const cd = darker(c, 0.35)
  // Small faces go without the blurs: a phone draws dozens of them.
  const soft = o.isSmall ? '' : `filter="url(#${id}s)"`
  const wide = o.isSmall ? '' : `filter="url(#${id}b)"`
  const L = 62 - w,
    R = 338 + w // shoulder ends
  const torso = `M200 262C168 270 128 282 ${L + 34} 300C${L + 4} 312 ${L - 8} 350 ${L - 14} 410L${L - 26} 570H${R + 26}L${R + 14} 410C${R + 8} 350 ${R - 4} 312 ${R - 34} 300C272 282 232 270 200 262Z`
  const defs = `<defs>${grad(id + 'c', lighter(c, 0.13), darker(c, 0.3))}${grad(id + 'k', lighter(sk, 0.14), blend(sk, sd, 0.35))}
 <clipPath id="${id}f"><path d="${FACE}"/></clipPath><clipPath id="${id}t"><path d="${torso}"/></clipPath>
 ${
   o.isSmall
     ? ''
     : `<filter id="${id}b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter>
 <filter id="${id}s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>`
 }</defs>`
  const body =
    shape(torso, `url(#${id}c)`) +
    `<g clip-path="url(#${id}t)">
  ${shape(`M${R - 60} 280C${R - 30} 380 ${R - 50} 470 ${R - 40} 580H${R + 60}V280Z`, '#120a06', 'opacity=".28" ' + wide + '')}
  ${oval(200, 268, 86, 34, '#120a06', `opacity=".45" ${wide}`)}
  ${line(`M${L + 46} 372C${L + 34} 430 ${L + 36} 500 ${L + 30} 570`, cd, 3.5)}${line(`M${R - 46} 372C${R - 34} 430 ${R - 36} 500 ${R - 30} 570`, darker(c, 0.5), 3.5)}
  ${line(`M${L + 44} 330C${L + 60} 344 ${L + 58} 362 ${L + 50} 376M${R - 44} 330C${R - 60} 344 ${R - 58} 362 ${R - 50} 376`, cd, 2.4, 'opacity=".7"')}
  ${line(`M${L - 4} 400C${L + 8} 408 ${L + 20} 408 ${L + 32} 402M${L - 10} 440C${L + 4} 450 ${L + 18} 450 ${L + 30} 442`, cd, 2.2, 'opacity=".6"')}
  ${line(`M${L + 30} 303C${L + 6} 314 ${L - 4} 350 ${L - 10} 410`, lighter(c, 0.5), 3, 'opacity=".45"')}
  ${o.front ? o.front() : ''}</g>`
  const nk = o.neck ?? 0
  const neck =
    shape(
      `M${168 - nk} 205C${170 - nk} 250 ${162 - nk} 270 ${150 - nk} 282C176 306 224 306 ${250 + nk} 282C${238 + nk} 270 ${230 + nk} 250 ${232 + nk} 205Z`,
      `url(#${id}k)`,
    ) +
    shape(
      `M${168 - nk} 218C186 248 218 248 ${232 + nk} 216L${234 + nk} 258C214 264 190 260 172 246Z`,
      sd,
      `opacity=".55" ${soft}`,
    )
  const ears =
    oval(148, 168, 10, 17, sk) +
    oval(147, 168, 5, 10, sd, 'opacity=".5"') +
    oval(252, 168, 10, 17, blend(sk, sd, 0.5)) +
    oval(253, 168, 5, 10, sd, 'opacity=".7"') +
    (o.hasEarring
      ? `<circle cx="146" cy="190" r="6" fill="none" stroke="#e0b24a" stroke-width="3"/>`
      : '')
  const mouthY = 211
  const face =
    shape(FACE, `url(#${id}k)`) +
    `<g clip-path="url(#${id}f)">
  ${shape('M214 84C230 118 224 146 222 162C228 186 226 204 214 246H270V84Z', sd, `opacity=".42" ${soft}`)}
  ${shape('M148 84H252V128C222 112 178 112 148 128Z', '#120a06', `opacity=".4" ${soft}`)}
  ${oval(170, 188, 13, 8, '#c4553a', 'opacity=".28" ' + soft + '')}${oval(231, 188, 11, 8, '#b04a34', 'opacity=".25" ' + soft + '')}
  ${o.hasStubble ? shape('M148 188C160 214 176 200 200 200C224 200 240 214 252 188V245H148Z', hair, `opacity=".28" ${soft}`) : ''}</g>
  ${oval(179, 162, 17, 11, sd, `opacity=".35" ${soft}`)}${oval(222, 162, 17, 11, sd, `opacity=".45" ${soft}`)}
  ${eye(179, o)}${eye(222, o)}${brow(179, o.browColor ?? hair, o)}${brow(222, darker(o.browColor ?? hair, 0.15), o)}
  ${shape('M203 152C206 172 214 184 214 192C212 200 202 201 197 199C206 192 206 176 203 152Z', sd, 'opacity=".6"')}${line('M190 193C187 198 191 201 195 199M197 200C202 203 212 202 213 194', sd, 2.4)}${line('M198 158C196 172 195 182 194 188', lighter(sk, 0.5), 3.5, 'opacity=".5"')}
  ${o.isOld ? line('M166 140C176 134 184 134 192 137M208 137C218 134 226 134 236 140M168 128C184 122 216 122 232 128', sd, 1.6, 'opacity=".6"') + line('M160 178L152 182M160 172L151 172M241 178L248 182M241 172L249 172', sd, 1.5, 'opacity=".6"') + line('M184 194C176 202 172 208 171 216M217 194C225 202 229 208 230 216', sd, 2, 'opacity=".55"') : line('M184 198C179 203 177 207 176 211M217 198C222 203 224 207 225 211', sd, 1.8, 'opacity=".4"')}
  ${o.hasScar ? line('M232 142L240 178', lighter(sk, 0.45), 3) + line('M234 142L242 178', sd, 1.2, 'opacity=".6"') : ''}`
  const lips =
    shape(
      `M184 ${mouthY}C190 ${mouthY - 4} 196 ${mouthY - 3} 200 ${mouthY - 1}C205 ${mouthY - 3} 211 ${mouthY - 4} 217 ${mouthY - (o.smirk ?? 0)}C210 ${mouthY + 9} 192 ${mouthY + 9} 184 ${mouthY}Z`,
      blend(sk, '#8a2e24', 0.5),
    ) +
    line(
      `M182 ${mouthY}C192 ${mouthY + 3} 208 ${mouthY + 3} 219 ${mouthY - 1 - (o.smirk ?? 0)}`,
      '#4a1c14',
      2.2,
    )
  return `${defs}<g>${o.behind ? o.behind() : ''}${body}${neck}${o.collar ? o.collar() : ''}${ears}${face}${lips}${o.beard ? o.beard() : ''}${o.glasses ?? ''}${o.top ? o.top() : ''}${o.props ? o.props() : ''}</g>`
}

const DOTS: readonly (readonly [number, number])[] = [
  [166, 108],
  [186, 92],
  [208, 98],
  [228, 86],
  [196, 76],
  [236, 108],
]

const strands = (paths: string, c: string, w = 1.8, op = 0.55): string =>
  line(paths, c, w, `opacity="${op}"`)
// facial hair
export const moustache = (c: string, k = 0): string =>
  shape(
    `M200 201C190 196 178 200 ${172 - k} ${212 + k * 0.2}C${166 - k} ${218 - k * 0.4} ${160 - k} ${214 - k * 0.8} ${158 - k} ${208 - k}C${160 - k} 222 184 220 200 208C216 220 ${241 + k} 222 ${243 + k} ${208 - k}C${241 + k} ${214 - k * 0.8} ${235 + k} ${218 - k * 0.4} ${229 + k} ${212 + k * 0.2}C222 200 211 196 200 201Z`,
    c,
  ) +
  strands('M194 204C184 203 176 210 168 215M207 204C217 203 225 210 233 215', lighter(c, 0.35), 1.5)
export const fullBeard =
  (c: string, len = 0, wd = 0): Part =>
  () =>
    shape(
      `M147 160C150 184 158 196 172 200C184 194 192 196 200 199C209 196 217 194 229 200C243 196 250 184 253 160C260 196 ${254 + wd} ${226 + len * 0.4} ${232 + wd * 0.6} ${244 + len * 0.7}C216 ${258 + len} 184 ${258 + len} ${168 - wd * 0.6} ${244 + len * 0.7}C${146 - wd} ${226 + len * 0.4} 140 196 147 160ZM185 210C190 219 211 219 216 210C208 207 193 207 185 210Z`,
      c,
      'fill-rule="evenodd"',
    ) +
    shape(
      `M216 240C236 226 250 206 253 172C260 200 ${254 + wd} ${226 + len * 0.4} ${232 + wd * 0.6} ${244 + len * 0.7}C224 ${252 + len * 0.8} 212 ${256 + len * 0.9} 204 ${256 + len * 0.9}Z`,
      darker(c, 0.45),
      'opacity=".5"',
    ) +
    strands(
      `M156 196C160 214 166 ${228 + len * 0.4} 176 ${240 + len * 0.6}M168 206C170 222 178 ${236 + len * 0.5} 188 ${248 + len * 0.8}M184 224C186 ${236 + len * 0.4} 192 ${246 + len * 0.7} 198 ${254 + len * 0.8}M216 224C216 236 212 ${246 + len * 0.6} 208 ${250 + len * 0.8}M232 206C230 222 226 ${234 + len * 0.4} 220 ${244 + len * 0.7}`,
      lighter(c, 0.35),
    ) +
    moustache(c)
export const goatee =
  (c: string): Part =>
  () =>
    shape('M186 224C194 220 206 220 214 224C218 238 210 258 200 268C190 258 182 238 186 224Z', c) +
    strands('M194 228C194 242 197 252 200 260M206 228C206 240 204 250 201 258', lighter(c, 0.4)) +
    moustache(c, 6)
// hair
export const locks =
  (c: string, len = 0): Part =>
  () =>
    shape(
      `M150 118C136 134 132 170 138 ${204 + len}C142 ${214 + len} 152 ${214 + len} 156 ${206 + len}C152 184 150 160 156 138Z`,
      c,
    ) +
    shape(
      `M250 118C264 134 268 170 262 ${204 + len}C258 ${214 + len} 248 ${214 + len} 244 ${206 + len}C248 184 250 160 244 138Z`,
      darker(c, 0.3),
    ) +
    strands(
      `M146 140C141 160 142 184 146 ${204 + len}M256 140C261 160 259 184 254 ${204 + len}`,
      lighter(c, 0.35),
    )
export const longHair =
  (c: string, len: number): Part =>
  () =>
    shape(
      `M140 120C116 160 122 220 118 ${250 + len}C150 ${270 + len} 250 ${270 + len} 282 ${250 + len}C278 220 284 160 260 120Z`,
      darker(c, 0.35),
    ) +
    strands(
      `M130 170C126 200 130 226 128 ${250 + len}M270 170C274 200 270 226 272 ${250 + len}`,
      c,
      3,
    )
// hats
export const broadHat =
  (c: string, band: string, feather?: string): Part =>
  () =>
    (feather
      ? shape('M262 78C300 20 356 20 374 58C352 48 330 58 316 74C300 90 280 96 262 92Z', feather) +
        strands(
          'M268 84C300 50 336 38 366 52M300 58L306 78M322 46L326 66M342 44L342 60',
          darker(feather, 0.35),
          2,
          0.6,
        )
      : '') +
    shape('M144 112C140 60 152 34 200 32C248 34 260 60 256 112Z', c) +
    shape('M222 34C254 42 260 70 256 112H226C234 84 232 56 222 34Z', '#0c0604', 'opacity=".4"') +
    line('M160 58C168 46 182 42 196 42', lighter(c, 0.4), 4, 'opacity=".5"') +
    shape('M143 94C170 82 230 82 257 94L258 112C226 98 174 98 142 112Z', band) +
    shape(
      'M84 118C96 92 140 88 200 88C260 88 304 92 316 118C322 134 296 134 276 126C240 112 160 112 124 126C104 134 78 134 84 118Z',
      c,
    ) +
    shape(
      'M84 118C78 134 104 134 124 126C160 112 240 112 276 126C296 134 322 134 316 118C318 126 296 124 276 118C240 104 160 104 124 118C104 124 82 126 84 118Z',
      '#0c0604',
      'opacity=".45"',
    ) +
    line('M92 112C110 96 150 93 200 93', lighter(c, 0.45), 2.5, 'opacity=".6"')
export const bandana =
  (c: string, dots?: string): Part =>
  () =>
    shape('M144 138C138 92 160 68 200 68C240 68 262 92 256 138C230 118 170 118 144 138Z', c) +
    shape(
      'M222 70C252 80 262 104 256 138C246 130 236 126 226 124C234 104 232 86 222 70Z',
      '#120604',
      'opacity=".35"',
    ) +
    shape(
      'M250 124C270 128 284 142 288 164C274 160 262 152 252 142ZM252 128C274 122 292 126 302 138C284 142 266 142 252 138Z',
      darker(c, 0.2),
    ) +
    line(
      'M150 122C180 106 220 106 250 122M158 98C176 84 190 80 204 80',
      darker(c, 0.35),
      2.2,
      'opacity=".7"',
    ) +
    (dots ? DOTS.map(([x, y]: readonly [number, number]) => oval(x, y, 3, 3, dots)).join('') : '')
export const knitCap =
  (c: string, b: string): Part =>
  () =>
    shape('M146 122C140 74 166 50 200 48C234 50 260 74 254 122Z', c) +
    shape('M222 52C250 62 258 88 254 122H228C234 96 232 72 222 52Z', '#0c0604', 'opacity=".35"') +
    strands(
      'M166 114C164 90 172 70 184 58M186 112C184 90 188 70 196 54M208 112C210 90 208 72 204 54M230 114C232 92 226 72 214 56',
      darker(c, 0.4),
      2,
      0.6,
    ) +
    shape(
      'M140 126C140 110 146 106 154 104C184 96 216 96 246 104C254 106 260 110 260 126C262 136 254 138 246 134C216 122 184 122 154 134C146 138 138 136 140 126Z',
      b,
    ) +
    strands(
      'M156 106V130M172 102V124M188 100V122M204 100V122M220 101V122M236 104V128',
      darker(b, 0.45),
      2,
      0.6,
    )
export const coif =
  (c: string): Part =>
  () =>
    shape(
      'M146 134C140 90 162 66 200 66C238 66 260 90 254 134C246 116 230 108 200 108C170 108 154 116 146 134Z',
      c,
    ) +
    shape(
      'M222 70C250 80 260 106 254 134C248 122 240 116 230 112C236 98 232 82 222 70Z',
      '#000',
      'opacity=".35"',
    ) +
    line('M156 104C160 86 176 76 196 74', lighter(c, 0.5), 3, 'opacity=".5"')
export const beret =
  (c: string, feather?: string): Part =>
  () =>
    (feather
      ? shape('M238 72C262 26 314 22 338 48C314 46 292 60 276 78C262 90 246 90 238 84Z', feather) +
        strands(
          'M246 78C272 48 304 38 328 46M276 50L284 68M296 42L302 56',
          darker(feather, 0.35),
          2,
          0.6,
        )
      : '') +
    shape(
      'M124 100C112 72 150 46 206 46C262 46 292 74 278 104C268 124 246 122 200 114C162 122 132 120 124 100Z',
      c,
    ) +
    shape(
      'M238 52C272 62 290 82 278 104C268 124 246 122 224 117C252 104 252 74 238 52Z',
      '#0c0604',
      'opacity=".38"',
    ) +
    line(
      'M140 84C150 68 176 58 200 57M154 98C176 84 212 82 244 90',
      lighter(c, 0.4),
      3,
      'opacity=".4"',
    ) +
    shape('M146 116C176 102 226 102 254 116L254 130C226 114 174 114 146 130Z', darker(c, 0.45))
export const turban =
  (c: string, cap: string): Part =>
  () =>
    shape('M168 74C170 44 230 44 232 74Z', cap) +
    shape(
      'M136 116C126 80 160 58 200 60C242 58 274 82 264 118C240 134 226 122 200 122C172 122 158 134 136 116Z',
      c,
    ) +
    shape(
      'M232 66C262 78 270 100 264 118C248 128 238 124 226 122C242 104 242 82 232 66Z',
      '#2a1a10',
      'opacity=".28"',
    ) +
    line(
      'M140 104C168 72 214 66 250 84M138 116C172 88 222 84 262 104M152 76C186 78 226 96 256 122M176 64C206 70 240 88 264 106',
      darker(c, 0.35),
      2.4,
      'opacity=".55"',
    )
// collars
export const ruff = (): Part => () =>
  shape(
    'M112 262C120 244 160 236 200 236C240 236 280 244 288 262C292 286 250 304 200 304C150 304 108 286 112 262Z',
    '#efe6d2',
  ) +
  [...Array(15)]
    .map((_, i) => {
      const a = Math.PI * (i / 14)
      const x = 200 - 86 * Math.cos(a),
        y = 262 + 40 * Math.sin(a)
      return line(
        `M${200 - 44 * Math.cos(a)} ${250 + 18 * Math.sin(a)}L${x} ${y}`,
        '#a8977a',
        2.2,
        'opacity=".75"',
      )
    })
    .join('') +
  shape('M160 248C180 262 220 262 240 248C230 240 170 240 160 248Z', '#5a4632', 'opacity=".5"')
export const flatCollar =
  (c = '#ece2cc'): Part =>
  () =>
    shape('M160 262C148 268 124 278 112 292C132 312 164 318 188 316L200 286Z', c) +
    shape('M240 262C252 268 276 278 288 292C268 312 236 318 212 316L200 286Z', darker(c, 0.16)) +
    line(
      'M116 294C136 310 164 315 186 313M284 294C264 310 236 315 214 313',
      darker(c, 0.4),
      2,
      'opacity=".5"',
    )
export const scarf =
  (c: string): Part =>
  () =>
    shape(
      'M150 256C170 282 230 282 250 256C262 268 262 286 246 294C220 306 180 306 154 294C138 286 138 268 150 256Z',
      c,
    ) +
    shape('M190 296L172 348L196 340L206 300Z', darker(c, 0.2)) +
    shape('M206 296L226 344L236 326L216 292Z', darker(c, 0.32)) +
    line(
      'M152 272C176 292 224 292 248 272M160 288C184 300 216 300 240 288',
      darker(c, 0.4),
      2.2,
      'opacity=".6"',
    )
export const openShirt =
  (sh: string, sk: string): Part =>
  () =>
    shape(
      'M160 268C140 272 120 282 108 292L150 420L156 570H244L250 420L292 292C280 282 260 272 240 268L204 372Z',
      sh,
    ) +
    shape('M168 272C176 304 190 336 204 368C216 336 228 304 234 272C214 296 186 296 168 272Z', sk) +
    line(
      'M160 268L204 372L240 268M130 300C138 340 150 380 156 416M268 300C262 340 252 380 248 416',
      darker(sh, 0.4),
      2.4,
      'opacity=".6"',
    ) +
    line(
      'M190 304C196 312 200 322 202 334M216 304C210 312 206 322 204 334',
      darker(sk, 0.4),
      1.8,
      'opacity=".5"',
    )
// fronts
export const buttons = (c = '#d9ab4c', n = 6): string =>
  line('M200 300V570', '#120a06', 2.6, 'opacity=".6"') +
  [...Array(n)]
    .map((_, i) => oval(208, 328 + i * 42, 6, 6, c) + oval(206, 326 + i * 42, 2, 2, '#fff3cf'))
    .join('')
export const lapels = (c: string): string =>
  shape('M150 280L108 296L166 430L198 570V400L160 300Z', c) +
  shape('M250 280L292 296L234 430L202 570V400L240 300Z', darker(c, 0.25))

/** The shaved crown and topknot of a man from Nagasaki. */
export const topknot: Part = () =>
  shape(
    'M150 128C148 96 170 80 200 80C230 80 252 96 250 128C240 108 226 100 200 100C174 100 160 108 150 128Z',
    '#1c1614',
  ) +
  shape('M186 84C180 60 190 50 202 50C216 50 222 62 214 84Z', '#1c1614') +
  line('M186 78C194 82 206 82 214 78', '#b98a3e', 4) +
  line('M164 104C172 92 184 88 194 87', '#6a5a50', 2.4, 'opacity=".7"')
/** A robe closed across the chest, over a white under-robe. */
export const crossedRobe =
  (inner: string, outer: string): Part =>
  () =>
    shape('M156 264C140 270 124 280 112 290L196 470L214 440Z', inner) +
    shape('M244 264C260 270 276 280 288 290L176 500L160 440Z', darker(inner, 0.12)) +
    shape('M112 288L96 298L170 520L200 470Z', outer) +
    shape('M288 288L304 298L190 540L166 480Z', darker(outer, 0.25))
/** Thin drooping whiskers. */
export const whiskers =
  (c: string): Part =>
  () =>
    line('M186 206C178 206 172 212 168 218M214 206C222 206 228 212 232 218', c, 4)
export const sash = (c: string): string =>
  shape('M40 470H360V508H40Z', c) + line('M40 482H360M40 496H360', darker(c, 0.5), 2)
