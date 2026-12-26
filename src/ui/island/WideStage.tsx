import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

type WideStageProps = {
  /** The painting's own size, in stage pixels. */
  width: number
  height: number
  /** The stage column shown in the middle at first, where the painting is wider than the frame. */
  start: number
  className: string
  /** Keeps the arrows down on the floor, where they cover nothing to touch. */
  hasLowArrows?: boolean
  /** The painting at the scale that fills the frame. */
  children: (scale: number) => ReactNode
}

/** How much of the frame one press of an arrow moves the view. */
const STEP = 0.7

/**
 * A painting that always fills its frame: where the frame is narrow (a phone) it is drawn
 * at the frame's height and slides sideways, by finger or by the arrows at its sides.
 */
export const WideStage = ({
  width,
  height,
  start,
  className,
  hasLowArrows = false,
  children,
}: WideStageProps) => {
  const frame = useRef<HTMLDivElement>(null)
  const slider = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [at, setAt] = useState(0)
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ w: entry.contentRect.width, h: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const scale = Math.max(size.w / width, size.h / height)
  const reach = Math.max(0, width * scale - size.w)
  const isReady = size.w > 0
  // The view opens at the start, and when the frame changes stays where the captain was looking.
  const looked = useRef<number>(undefined)
  useLayoutEffect(() => {
    if (isReady && slider.current)
      slider.current.scrollLeft = (looked.current ?? start) * scale - size.w / 2
  }, [isReady, start, scale, size.w])
  const follow = (left: number) => {
    setAt(left)
    if (reach > 0) looked.current = (left + size.w / 2) / scale
  }
  const slide = (way: 1 | -1) =>
    slider.current?.scrollBy({ left: way * size.w * STEP, behavior: 'smooth' })
  return (
    <div ref={frame} className={`relative overflow-hidden ${className}`}>
      <div
        ref={slider}
        data-slider
        onScroll={(event) => follow(event.currentTarget.scrollLeft)}
        className="absolute inset-0 [scrollbar-width:none] overflow-x-auto overflow-y-hidden overscroll-x-contain [&::-webkit-scrollbar]:hidden"
      >
        {/* The sky is what a low frame leaves out, never the quay. */}
        <div className="relative" style={{ width: width * scale, height: '100%' }}>
          <div
            className="absolute bottom-0 left-0"
            style={{ width: width * scale, height: height * scale }}
          >
            {isReady && children(scale)}
          </div>
        </div>
      </div>
      {at > 8 && <Arrow way={-1} isLow={hasLowArrows} onPress={slide} />}
      {at < reach - 8 && <Arrow way={1} isLow={hasLowArrows} onPress={slide} />}
    </div>
  )
}

type ArrowProps = { way: 1 | -1; isLow: boolean; onPress: (way: 1 | -1) => void }

const Arrow = ({ way, isLow, onPress }: ArrowProps) => (
  <button
    type="button"
    onClick={() => onPress(way)}
    aria-label={way === 1 ? 'Далі праворуч' : 'Далі ліворуч'}
    className={`absolute flex h-11 w-11 items-center justify-center rounded-full border border-[#8a6440] bg-[#f6ecd6]/90 text-[#3f2c1a] shadow-md active:scale-95 ${isLow ? 'bottom-3' : 'top-[62%]'} ${
      way === 1 ? 'right-1.5' : 'left-1.5'
    }`}
  >
    <svg viewBox="0 0 12 20" className="h-5 w-3" aria-hidden="true">
      <path
        d={way === 1 ? 'M2 2L10 10L2 18' : 'M10 2L2 10L10 18'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </button>
)
