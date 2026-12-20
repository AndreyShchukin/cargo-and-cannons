import { useEffect, useState, type ReactNode, type RefObject } from 'react'

type SceneBoxProps = {
  frame: RefObject<HTMLDivElement | null>
  width: number
  height: number
  scale: number
  isPanorama: boolean
  /** Background behind the stage while it loads. */
  className: string
  /** Where the view starts in a panorama, as a share of the scene's width. */
  focusX?: number
  /** Drawn over the visible part, not the whole scrolled picture (the loader). */
  overlay?: ReactNode
  children: ReactNode
}

/**
 * The frame a scene sits in. Normally it keeps the scene's shape at the
 * width given. As a panorama it fills the height given and the captain pans
 * along it with a finger, tapping the places in the picture itself.
 */
export const SceneBox = (props: SceneBoxProps) => {
  const { frame, width, height, isPanorama, className, overlay, children } = props
  if (!isPanorama) {
    return (
      <div
        ref={frame}
        className={`relative w-full overflow-hidden ${className}`}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {children}
        {overlay}
      </div>
    )
  }
  return <Panorama {...props} />
}

const Panorama = ({
  frame,
  width,
  height,
  scale,
  className,
  focusX = 0.5,
  overlay,
  children,
}: SceneBoxProps) => {
  const [edges, setEdges] = useState({ left: false, right: false })
  const noteEdges = () => {
    const element = frame.current
    if (!element) return
    const { scrollLeft, scrollWidth, clientWidth } = element
    const left = scrollLeft > 8
    const right = scrollLeft < scrollWidth - clientWidth - 8
    setEdges((now) => (now.left === left && now.right === right ? now : { left, right }))
  }
  // Open on the place asked for once the stage has its size, and again if the screen turns.
  useEffect(() => {
    const element = frame.current
    if (!element || element.clientWidth === 0) return
    element.scrollTo({ left: width * scale * focusX - element.clientWidth / 2 })
  }, [frame, width, scale, focusX])
  useEffect(noteEdges)
  return (
    <div className={`relative h-full w-full overflow-hidden ${className}`}>
      <div
        ref={frame}
        onScroll={noteEdges}
        className="scene-panorama h-full w-full overflow-x-auto overflow-y-hidden overscroll-x-contain"
      >
        <div className="relative" style={{ width: width * scale, height: height * scale }}>
          {children}
        </div>
      </div>
      <PanHint side="left" isShown={edges.left} />
      <PanHint side="right" isShown={edges.right} />
      {overlay}
    </div>
  )
}

/** A soft shadow and arrow at an edge that has more of the scene beyond it. */
const PanHint = ({ side, isShown }: { side: 'left' | 'right'; isShown: boolean }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none absolute inset-y-0 ${side === 'left' ? 'left-0 bg-linear-to-r' : 'right-0 bg-linear-to-l'} flex w-9 items-center from-black/35 to-transparent transition-opacity duration-300 ${side === 'left' ? 'justify-start pl-1' : 'justify-end pr-1'} ${isShown ? 'opacity-100' : 'opacity-0'}`}
  >
    <span className="scene-pan-arrow text-2xl leading-none font-bold text-[#f7ecd0] drop-shadow">
      {side === 'left' ? '‹' : '›'}
    </span>
  </div>
)
