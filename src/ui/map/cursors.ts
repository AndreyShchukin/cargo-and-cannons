/**
 * Pointers for the map, drawn in the ink and parchment of an old chart.
 * Each is an SVG data URL with its hotspot and a plain fallback.
 */

const INK = '#2f1e0f'
const PARCHMENT = '#f6ecd2'
const GOLD = '#b8862f'

const cursorOf = (svg: string, hotspotX: number, hotspotY: number, fallback: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotspotX} ${hotspotY}, ${fallback}`

/** A goose quill, nib at the top left: the map's everyday pointer. */
const QUILL = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
<g stroke-linejoin="round" stroke-linecap="round">
<path d="M5 5 C11 6 20 11 29 23 C29 26 27 28 24 28 C14 21 8 13 5 5 Z" fill="${PARCHMENT}" stroke="${PARCHMENT}" stroke-width="3.2"/>
<path d="M5 5 C11 6 20 11 29 23 C29 26 27 28 24 28 C14 21 8 13 5 5 Z" fill="${PARCHMENT}" stroke="${INK}" stroke-width="1.2"/>
<path d="M12 13 L15 11 M15 16 L19 13.5 M18 19 L22.5 16.5 M21 22 L25.5 19.5" fill="none" stroke="${INK}" stroke-width="0.7" opacity="0.6"/>
<path d="M5 5 L28 28" fill="none" stroke="${INK}" stroke-width="1.1"/>
<path d="M1.5 1.5 L7.5 4.5 L4.5 7.5 Z" fill="${INK}" stroke="${PARCHMENT}" stroke-width="0.8"/>
</g></svg>`

/** A ship's anchor, for whatever can be picked: ports and the ship itself. */
const ANCHOR = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<g stroke="${PARCHMENT}" stroke-width="4.6">
<circle cx="16" cy="5.5" r="2.6"/><path d="M16 8 V28 M10 11.5 H22 M6 19.5 Q7.5 28 16 28 Q24.5 28 26 19.5"/>
</g>
<g stroke="${INK}" stroke-width="2">
<circle cx="16" cy="5.5" r="2.6" stroke="${GOLD}"/><path d="M16 8 V28 M10 11.5 H22 M6 19.5 Q7.5 28 16 28 Q24.5 28 26 19.5"/>
<path d="M3.5 21.5 L6 18.5 L8.8 21 M23.2 21 L26 18.5 L28.5 21.5" stroke-width="1.8"/>
</g></g></svg>`

export const MAP_CURSOR = cursorOf(QUILL, 2, 2, 'crosshair')
export const PICK_CURSOR = cursorOf(ANCHOR, 16, 16, 'pointer')
