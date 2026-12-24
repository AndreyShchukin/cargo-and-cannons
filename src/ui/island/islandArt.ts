import { useEffect, useState } from 'react'
import type { BuildingId } from '../../data/island.ts'
import garden from './art/garden.svg?url'
import store from './art/store.svg?url'
import well from './art/well.svg?url'

export const BUILDING_ART: Record<BuildingId, string> = { well, store, garden }

let camp: string | undefined

/**
 * The camp's harbour as markup, so that finished buildings can be switched on in it.
 * It comes in on the first landing and stays at hand.
 */
export const useCampArt = (): string | undefined => {
  const [art, setArt] = useState(camp)
  useEffect(() => {
    if (camp) return
    let isWanted = true
    void import('./art/camp.svg?raw').then((file: { default: string }) => {
      camp = file.default
      if (isWanted) setArt(camp)
    })
    return () => {
      isWanted = false
    }
  }, [])
  return art
}
