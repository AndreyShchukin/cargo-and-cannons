import { useEffect, useState } from 'react'
import type { BasemapTile } from './basemap.ts'

/** Tile pictures the chart has already painted once: these show at once when mounted again. */
const paintedTiles = new Set<string>()

/** Longest time the old tiles stay under new ones that have not arrived. */
const HOLD_MS = 1500

type Shown = { signature: string; tiles: BasemapTile[]; held: BasemapTile[] }

const signatureOf = (tiles: BasemapTile[]) => tiles.map(({ key }) => key).join()

const waitingFor = (tiles: BasemapTile[]) => tiles.some(({ href }) => !paintedTiles.has(href))

/**
 * The basemap tiles for the current view. When the view moves to tiles that are not
 * painted yet (zooming out switches to a coarser level), the previous tiles stay
 * underneath until the new ones have loaded, so the chart never drops to the blurry
 * whole-sheet picture for a frame.
 */
export const BasemapTiles = ({ tiles }: { tiles: BasemapTile[] }) => {
  const signature = signatureOf(tiles)
  const [shown, setShown] = useState<Shown>({ signature, tiles, held: [] })
  if (shown.signature !== signature) {
    const wanted = new Set(tiles.map(({ key }) => key))
    const previous = new Map([...shown.held, ...shown.tiles].map((tile) => [tile.key, tile]))
    const held = waitingFor(tiles)
      ? [...previous.values()].filter(({ key }) => !wanted.has(key))
      : []
    setShown({ signature, tiles, held })
  }

  const holding = shown.held.length > 0
  useEffect(() => {
    if (!holding) return
    const timer = window.setTimeout(() => setShown((now) => ({ ...now, held: [] })), HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [holding, signature])

  const onLoad = (href: string) => {
    paintedTiles.add(href)
    if (!holding || waitingFor(shown.tiles)) return
    // Let the last new tile reach the screen before the old ones go.
    requestAnimationFrame(() =>
      setShown((now) => (now.signature === signature ? { ...now, held: [] } : now)),
    )
  }

  return (
    <>
      {shown.held.map(({ key, href, ...box }) => (
        <image key={key} href={href} {...box} preserveAspectRatio="none" />
      ))}
      {shown.tiles.map(({ key, href, ...box }) => (
        <image
          key={key}
          href={href}
          {...box}
          preserveAspectRatio="none"
          onLoad={() => onLoad(href)}
        />
      ))}
    </>
  )
}
