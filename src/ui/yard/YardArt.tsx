import { memo, useMemo } from 'react'
import { WORKSHOPS, type WorkshopId } from '../../data/workshops.ts'
import type { PortId } from '../../data/ports.ts'
import { MANORS } from '../../data/realEstate.ts'
import { crowdOf } from '../people/origins.ts'
import { useSceneArt } from '../sceneArt.ts'
import { craftArt } from './art/crafts.ts'
import { LAND_HEIGHT, LAND_WIDTH, landPicture } from './art/lands.ts'
import { ROOM_HEIGHT, ROOM_WIDTH, YARD_DEFS } from './art/things.ts'
import { townPaintOf, yardBackdrop, yardFront, yardZone, type YardState } from './art/town.ts'
import { layoutFor, STREET, YARD_HEIGHT, YARD_WIDTH, type YardBox } from './yardLayout.ts'

type LayersProps = { art: string; state: YardState }

/**
 * The painted yard in two sheets: the still town behind, and in front everything that can be owned,
 * with its fires and workers. All of it is our own markup, without scripts or links.
 */
export const YardLayers = memo(({ art, state }: LayersProps) => {
  const paint = useMemo(() => townPaintOf(art), [art])
  const back = useMemo(() => ({ __html: YARD_DEFS + yardBackdrop(paint) }), [paint])
  const front = useMemo(() => ({ __html: yardFront(paint, state) }), [paint, state])
  const viewBox = `0 0 ${YARD_WIDTH} ${YARD_HEIGHT}`
  return (
    <>
      <svg viewBox={viewBox} aria-hidden="true" className="yard-back absolute inset-0" dangerouslySetInnerHTML={back} />
      <svg viewBox={viewBox} aria-hidden="true" className="absolute inset-0" dangerouslySetInnerHTML={front} />
    </>
  )
})

const FRAME = 'w-full shrink-0 overflow-hidden rounded border-2 border-amber-900/50 shadow-inner'

type PictureProps = { viewBox: string; markup: string; isIdle?: boolean; className: string }

const Picture = ({ viewBox, markup, isIdle = false, className }: PictureProps) => {
  const html = useMemo(() => ({ __html: markup }), [markup])
  return (
    <div className={`${FRAME} ${className}`}>
      <svg
        viewBox={viewBox}
        aria-hidden="true"
        preserveAspectRatio="xMidYMid slice"
        className={`block h-full w-full ${isIdle ? 'yard-idle' : ''}`}
        dangerouslySetInnerHTML={html}
      />
    </div>
  )
}

type WorkshopPictureProps = {
  workshopId: WorkshopId
  /** An idle workshop stands dark, its fires out. */
  isIdle: boolean
  isPaused: boolean
  className?: string
}

/** The inside of one workshop, with its people at work. */
export const WorkshopPicture = memo(
  ({ workshopId, isIdle, isPaused, className = '' }: WorkshopPictureProps) => (
    <Picture
      viewBox={`0 0 ${ROOM_WIDTH} ${ROOM_HEIGHT}`}
      markup={YARD_DEFS + craftArt(workshopId, crowdOf(WORKSHOPS[workshopId].portId))}
      isIdle={isIdle}
      className={`${isPaused ? 'yard-paused' : ''} ${className}`}
    />
  ),
)

type LandPictureProps = { portId: PortId; isOwned: boolean; className?: string }

export const LandPicture = memo(({ portId, isOwned, className = '' }: LandPictureProps) => (
  <Picture
    viewBox={`0 0 ${LAND_WIDTH} ${LAND_HEIGHT}`}
    markup={YARD_DEFS + landPicture(MANORS[portId].good, isOwned)}
    className={className}
  />
))

/** The part of the yard shown on the warehouse's or the houses' own page. */
const cropOf = (state: YardState, zone: 'warehouse' | 'houses'): YardBox => {
  const { x, w } = layoutFor(state.workshops.length)[zone]
  const [width, below] = zone === 'warehouse' ? [340, 46] : [372, 34]
  const height = (width * ROOM_HEIGHT) / ROOM_WIDTH
  const left = Math.min(Math.max(0, x + w / 2 - width / 2), YARD_WIDTH - width)
  return { x: left, y: STREET + below - height, w: width, h: height }
}

type CropProps = { state: YardState; zone: 'warehouse' | 'houses'; className?: string }

/** A closer look at the warehouse or the houses of this very yard. */
export const YardCrop = ({ state, zone, className = '' }: CropProps) => {
  const art = useSceneArt('port', state.portId)
  const markup = useMemo(() => {
    if (!art) return ''
    const paint = townPaintOf(art)
    return YARD_DEFS + yardBackdrop(paint) + yardZone(paint, state, zone)
  }, [art, state, zone])
  const { x, y, w, h } = cropOf(state, zone)
  return <Picture viewBox={`${x} ${y} ${w} ${h}`} markup={markup} className={className} />
}
