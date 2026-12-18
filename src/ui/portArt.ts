import type { PortId } from '../data/ports.ts'

const panoramas = import.meta.glob<string>('./captainArt/ports/*.webp', {
  eager: true,
  import: 'default',
})

export const portArt = (id: PortId): string | undefined => panoramas[`./captainArt/ports/${id}.webp`]
