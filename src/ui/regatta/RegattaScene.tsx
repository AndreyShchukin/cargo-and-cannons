import './regatta.css'
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { PortId } from '../../data/ports.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import { formatAmount } from '../format.ts'
import { useSceneArt } from '../sceneArt.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK, type ShipLook } from '../ships/shipLooks.ts'
import { Medal } from './RegattaParts.tsx'

/** A ship out on the water: one race sailed, or the captain's own at the start. */
export type Boat = {
  id: string
  name: string
  /** Absent for a ship still to race. */
  place?: number
  score?: number
  isOwn: boolean
}

/** Where the ships lie, as shares of the water's width and depth; the nearest is the biggest. */
const BERTHS = [
  { x: 0.42, y: 0.68, size: 1 },
  { x: 0.74, y: 0.3, size: 0.72 },
  { x: 0.2, y: 0.24, size: 0.62 },
  { x: 0.48, y: 0.14, size: 0.54 },
] as const

/** Narrower water has no room for the last berth. */
const ROOMY = 700

/** Sails and pennants that tell the captain's earlier races apart. */
const LOOKS: readonly ShipLook[] = [
  PLAYER_LOOK,
  { hull: '#6e4a2c', hullDark: '#3f2a17', sail: '#e6d9ba', pennant: '#3f5a66' },
  { hull: '#5e4630', hullDark: '#33261a', sail: '#f0e2c0', pennant: '#5f6b33' },
  { hull: '#5a3b28', hullDark: '#322013', sail: '#efe0bb', pennant: '#d9a441' },
]

/** The part of a port's picture above the water: its quay ends here, in the picture's pixels. */
const QUAY_FOOT = 428
const PICTURE_WIDTH = 1112
/** The share of the scene the town takes. */
const TOWN_SHARE = 0.46

/** The height of a ship's drawing to its width, and of the plate under it in pixels. */
const SHIP_RATIO = 34 / 48
const PLATE_HEIGHT = 54

type Size = { width: number; height: number }

const useSize = () => {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<Size>({ width: 0, height: 0 })
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const update = () => setSize({ width: box.clientWidth, height: box.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])
  return { ref, size }
}

type RegattaSceneProps = {
  portId: PortId
  shipType: ShipTypeId
  boats: readonly Boat[]
  /** The ship picked out, if any. */
  chosen?: string | undefined
  onChoose?: (id: string) => void
  /** Pixels at the right covered by the paper: the ships keep clear of them. */
  coveredRight?: number
  hasBunting?: boolean
}

/** The harbour of the week, seen from the water, with the racing ships before it. */
export const RegattaScene = ({
  portId,
  shipType,
  boats,
  chosen,
  onChoose,
  coveredRight = 0,
  hasBunting = false,
}: RegattaSceneProps) => {
  const { ref, size } = useSize()
  const { width, height } = size
  const shore = Math.round(height * TOWN_SHARE)
  const depth = height - shore
  const open = Math.max(0, width - coveredRight)
  const unit = Math.min(open * 0.46, depth * 0.72, 300)
  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden bg-[#3f6b74]">
      <Town portId={portId} width={width} height={shore + 1} />
      <Water width={width} height={depth} top={shore} />
      <Buoy x={open * 0.94} y={shore + depth * 0.42} scale={unit / 240} />
      {boats.slice(0, open < ROOMY ? BERTHS.length - 1 : BERTHS.length).map((boat, index) => {
        const berth = BERTHS[index % BERTHS.length] ?? BERTHS[0]
        const span = unit * berth.size
        return (
          <BoatAfloat
            key={boat.id}
            boat={boat}
            shipType={shipType}
            look={LOOKS[index % LOOKS.length] ?? PLAYER_LOOK}
            isChosen={chosen === boat.id}
            onChoose={onChoose}
            style={{
              left: open * berth.x,
              top: shore + Math.min(depth * berth.y, depth - (span * SHIP_RATIO + PLATE_HEIGHT) / 2),
              width: span,
              zIndex: Math.round(berth.y * 10),
            }}
          />
        )
      })}
      {hasBunting && <Bunting width={width} />}
    </div>
  )
}

const Town = memo(({ portId, width, height }: { portId: PortId } & Size) => {
  const art = useSceneArt('port', portId)
  const markup = useMemo(() => {
    if (!art || width === 0) return undefined
    // Cut to the shape of the space, from the foot of the quay up.
    const tall = Math.min(QUAY_FOOT, (PICTURE_WIDTH * height) / width)
    const box = `0 ${QUAY_FOOT - tall} ${PICTURE_WIDTH} ${tall}`
    const svg = art.replace(
      /<svg[^>]*>/,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" preserveAspectRatio="xMidYMax slice">`,
    )
    return { __html: svg }
  }, [art, width, height])
  return (
    <div
      aria-hidden="true"
      className="regatta-shore pointer-events-none absolute inset-x-0 top-0 overflow-hidden bg-[#cfd8d3]"
      style={{ height }}
      // The picture is our own file from the repository, drawn without scripts or links.
      {...(markup && { dangerouslySetInnerHTML: markup })}
    />
  )
})

const WAVES = 70

const Water = memo(({ width, height, top }: Size & { top: number }) => (
  <svg
    aria-hidden="true"
    width={width}
    height={height}
    className="absolute left-0"
    style={{ top, background: 'linear-gradient(#6d989a, #3f6b74 35%, #1f3f4b)' }}
  >
    {Array.from({ length: WAVES }, (_, i) => {
      // Scattered by step, not by chance; wider and slower towards the viewer.
      const near = ((i * 37) % WAVES) / WAVES
      const y = 14 + near * near * (height - 14)
      const x = (i * 211) % Math.max(1, width)
      const reach = 14 + near * 46
      return (
        <path
          key={i}
          d={`M${x} ${y} q ${reach / 4} ${-2 - near * 3} ${reach / 2} 0 t ${reach / 2} 0`}
          stroke="#dfeae2"
          strokeWidth={0.8 + near}
          fill="none"
          opacity={0.16 + near * 0.18}
        />
      )
    })}
  </svg>
))

/** The mark of the starting line. */
const Buoy = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
  <svg
    viewBox="-30 -66 70 88"
    aria-hidden="true"
    className="absolute overflow-visible"
    style={{ left: x - 30 * scale, top: y - 66 * scale, width: 70 * scale }}
    stroke="#2f1e0f"
    strokeWidth="1.6"
    strokeLinejoin="round"
  >
    <ellipse cx="0" cy="13" rx="26" ry="4" fill="#16303a" opacity=".35" stroke="none" />
    <path d="M0 0V-62" strokeWidth="3" />
    <path d="M1 -62 L34 -53 L1 -42Z" fill="#d9a441" />
    <path d="M-15 0 Q0 -10 15 0 L11 13 H-11Z" fill="#8a3a1e" />
    <path d="M-13 6H13" stroke="#f1e4c3" strokeWidth="3" />
  </svg>
)

type BoatAfloatProps = {
  boat: Boat
  shipType: ShipTypeId
  look: ShipLook
  isChosen: boolean
  onChoose: ((id: string) => void) | undefined
  style: CSSProperties
}

const BoatAfloat = ({ boat, shipType, look, isChosen, onChoose, style }: BoatAfloatProps) => (
  <button
    type="button"
    disabled={!onChoose}
    aria-pressed={onChoose ? isChosen : undefined}
    onClick={() => onChoose?.(boat.id)}
    className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center font-serif disabled:cursor-default"
    style={style}
  >
    <svg viewBox="-24 -29 48 34" className="regatta-boat block w-full overflow-visible">
      <ellipse cx="0" cy="3" rx="20" ry="2.4" fill="#10262e" opacity=".32" />
      <ShipFigure type={shipType} look={look} />
      <path
        d="M-19 2.6 Q-12 0.8 -5 2.6 T9 2.6 T22 2.4"
        stroke="#e9f0e6"
        strokeWidth=".9"
        fill="none"
        opacity=".75"
      />
    </svg>
    <span
      className={`-mt-1 flex items-center gap-1.5 rounded-[3px] border px-2 py-1 whitespace-nowrap shadow-[0_3px_7px_rgba(0,0,0,.4)] ${
        boat.isOwn || isChosen
          ? 'border-[#d9a441] bg-[#5a3a1c] text-amber-100'
          : 'border-[#a98650] bg-[#f6ebcb] text-[#2a1f14]'
      }`}
    >
      {boat.place !== undefined && <Medal place={boat.place} />}
      <span className="flex flex-col text-left leading-tight">
        <b className="max-w-36 truncate text-[14px]">{boat.name}</b>
        {boat.score !== undefined && (
          <small className="font-sans text-[13px] tabular-nums">{formatAmount(boat.score)}</small>
        )}
      </span>
    </span>
  </button>
)

const FLAGS = ['#8a3a1e', '#d9a441', '#3f5a66', '#5f6b33', '#f1e4c3']

/** Flags strung across the finish. */
const Bunting = ({ width }: { width: number }) => {
  const count = Math.max(8, Math.round(width / 46))
  const sag = 26
  return (
    <svg aria-hidden="true" width={width} height="90" className="pointer-events-none absolute top-0 left-0 max-sm:top-14">
      <path d={`M0 8 Q ${width / 2} ${8 + sag * 2} ${width} 8`} stroke="#4a2c14" strokeWidth="2" fill="none" />
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count
        return (
          <path
            key={i}
            d={`M${t * width - 10} ${8 + sag * 4 * t * (1 - t)} h20 l-10 21Z`}
            fill={FLAGS[i % FLAGS.length]}
            stroke="#4a2c14"
          />
        )
      })}
    </svg>
  )
}
