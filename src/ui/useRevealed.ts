import { useEffect, useState } from 'react'

/**
 * Whether a freshly arrived picture has had a frame to be drawn. The loader stays on top until
 * then, so the player never sees a half-painted scene. A picture already at hand shows at once.
 */
export const useRevealed = (art: string | undefined): boolean => {
  const [revealed, setRevealed] = useState<string | undefined>(art)
  useEffect(() => {
    if (!art || revealed === art) return
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setRevealed(art))
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [art, revealed])
  return art !== undefined && revealed === art
}
