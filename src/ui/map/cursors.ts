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

/** An inked arrow with a gilt edge, for whatever can be clicked: buttons, ports, ships. */
const ARROW = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
<g stroke-linejoin="round" stroke-linecap="round">
<path d="M3 3 L3 24 L8.6 18.8 L12.6 27.4 L16.8 25.5 L12.9 17 L20.5 17 Z" fill="${INK}" stroke="${PARCHMENT}" stroke-width="3"/>
<path d="M3 3 L3 24 L8.6 18.8 L12.6 27.4 L16.8 25.5 L12.9 17 L20.5 17 Z" fill="${INK}" stroke="${GOLD}" stroke-width="1"/>
<path d="M5.5 8.5 L5.5 18" fill="none" stroke="${GOLD}" stroke-width="0.9" opacity="0.8"/>
</g></svg>`

export const MAP_CURSOR = cursorOf(QUILL, 2, 2, 'crosshair')
export const PICK_CURSOR = cursorOf(ARROW, 3, 3, 'pointer')

/** Two crossed sabres, for another ship: click to give chase and attack. */
const SABRES = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
<g stroke-linejoin="round" stroke-linecap="round" fill="none">
<path d="M4 4 C12 8 19 15 24 23 M28 4 C20 8 13 15 8 23" stroke="${PARCHMENT}" stroke-width="4.4"/>
<path d="M4 4 C12 8 19 15 24 23 M28 4 C20 8 13 15 8 23" stroke="${INK}" stroke-width="1.8"/>
<path d="M21 26 L27 20 M5 20 L11 26" stroke="${PARCHMENT}" stroke-width="4.4"/>
<path d="M21 26 L27 20 M5 20 L11 26" stroke="${GOLD}" stroke-width="2"/>
<path d="M24 23 L28 28 M8 23 L4 28" stroke="${PARCHMENT}" stroke-width="4"/>
<path d="M24 23 L28 28 M8 23 L4 28" stroke="${INK}" stroke-width="2.2"/>
</g></svg>`

export const ATTACK_CURSOR = cursorOf(SABRES, 16, 12, 'crosshair')
