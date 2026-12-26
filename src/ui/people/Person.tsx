import { memo, useId, useMemo } from 'react'
import type { OfficerRole } from '../../data/crew.ts'
import type { PortId } from '../../data/ports.ts'
import { BOATSWAIN, CHANDLER, SHIPWRIGHT, lookOf, sailorLook, type Post } from './cast.ts'
import { figure, type FigureLook } from './figure.ts'

type FigureProps = { look: FigureLook; isSmall?: boolean; className?: string }

/** The drawing is our own code, without scripts or links, so it can go in as markup. */
export const Figure = ({ look, isSmall = false, className = '' }: FigureProps) => {
  const id = `p${useId().replace(/\W/g, '')}`
  const markup = useMemo(() => ({ __html: figure(id, { ...look, isSmall }) }), [id, look, isSmall])
  return (
    <svg
      viewBox="0 0 400 560"
      aria-hidden="true"
      className={className}
      dangerouslySetInnerHTML={markup}
    />
  )
}

type PersonProps = {
  post: Post
  name: string
  portId: PortId
  isSmall?: boolean
  className?: string
}

/** A helper, steward or captain, as his post, name and port make him. */
export const Person = memo(({ post, name, portId, ...rest }: PersonProps) => {
  const look = useMemo(() => lookOf(post, name, portId), [post, name, portId])
  return <Figure look={look} {...rest} />
})

type SailorProps = { portId: PortId; index: number; isSmall?: boolean; className?: string }

/** One of the port's common sailors. */
export const Sailor = memo(({ portId, index, ...rest }: SailorProps) => {
  const look = useMemo(() => sailorLook(portId, index), [portId, index])
  return <Figure look={look} {...rest} />
})

export const Boatswain = memo(({ className }: { className?: string }) => (
  <Figure look={BOATSWAIN} className={className ?? ''} />
))

export const Chandler = memo(({ className }: { className?: string }) => (
  <Figure look={CHANDLER} className={className ?? ''} />
))

export const Shipwright = memo(({ className }: { className?: string }) => (
  <Figure look={SHIPWRIGHT} className={className ?? ''} />
))

type FaceProps = { role: OfficerRole; name?: string | undefined; portId: PortId }

/** A round portrait; without a name, the empty place's silhouette. */
export const RoleFace = ({ role, name, portId }: FaceProps) => (
  <span
    className={`relative block h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#8a6440] short:h-10 short:w-10 ${name ? 'bg-[#d9c494]' : 'border-dashed bg-[#ecdfbe]'}`}
  >
    <Person
      post={role}
      name={name ?? ''}
      portId={portId}
      isSmall
      className={`absolute top-[-25%] left-[-50%] w-[200%] max-w-none ${name ? '' : 'opacity-20 brightness-0'}`}
    />
  </span>
)
