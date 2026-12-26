import { WideStage } from './WideStage.tsx'

type Thing = {
  /** The box around what is touched, in the painting's own pixels. */
  box: { x: number; y: number; w: number; h: number }
  /** Where its name stands, by its own left, middle or right. */
  name: { x: number; y: number; anchor: 'start' | 'middle' | 'end' }
}

/** One painting of a table with things on it to touch. */
export type TableArt<Id extends string> = {
  art: string
  width: number
  height: number
  className: string
  things: Record<Id, Thing>
}

/** The frame for a wide painting on a screen, and for a tall one on a phone held upright. */
export const WIDE_TABLE =
  'hidden w-full sm:block sm:aspect-[1400/610] sm:max-h-[calc(100dvh-22rem)] short:aspect-auto! short:h-full! short:max-h-none! short:w-[60%]!'
export const TALL_TABLE = 'h-[calc(100dvh-30.5rem)] max-h-[27rem] min-h-80 w-full sm:hidden'

const SHIFT = { start: '', middle: '-translate-x-1/2', end: '-translate-x-full' } as const

type TablePaintingProps<Id extends string> = {
  /** The same table twice: wide for a screen, tall for a phone held upright. */
  paintings: readonly TableArt<Id>[]
  /** What can be touched now, and what each thing is called. */
  things: readonly Id[]
  labels: Record<Id, string>
  picked: Id | undefined
  onPick: (thing: Id) => void
}

/** A painted table: whatever lies on it is touched, not chosen from a list. */
export const TablePainting = <Id extends string>({
  paintings,
  things: ids,
  labels,
  picked,
  onPick,
}: TablePaintingProps<Id>) =>
  paintings.map(({ art, width, height, className, things }) => (
    <WideStage
      key={art}
      width={width}
      height={height}
      start={width / 2 + (width > height ? 70 : 0)}
      className={`bg-[#2a1a0e] ${className}`}
    >
      {(scale) => (
        <>
          <img src={art} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
          {ids.map((id) => {
            const { box, name } = things[id]
            const isPicked = picked === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isPicked}
                onClick={() => onPick(id)}
                className={`absolute cursor-pointer rounded-2xl border-[3px] outline-none transition-colors ${
                  isPicked
                    ? 'z-1 border-[#ffd98a] bg-[#ffd98a]/15 shadow-[0_0_22px_rgba(255,217,138,.55)]'
                    : 'border-transparent hover:border-[#ffd98a]/60 focus-visible:border-[#ffd98a]'
                }`}
                style={{
                  left: box.x * scale,
                  top: box.y * scale,
                  width: box.w * scale,
                  height: box.h * scale,
                }}
              >
                <span
                  className={`absolute flex min-h-11 -translate-y-1/2 items-center border px-3 font-serif text-base font-bold whitespace-nowrap shadow-md sm:text-lg short:min-h-9 short:px-2 short:text-sm! ${SHIFT[name.anchor]} ${
                    isPicked
                      ? 'border-[#e2bd62] bg-[#5a3a20] text-[#f6ecd6]'
                      : 'border-[#b89a6a] bg-[#f6ecd6] text-[#3f2c1a]'
                  }`}
                  style={{
                    left: (name.x - box.x) * scale - 3,
                    top: (name.y - box.y) * scale - 3,
                  }}
                >
                  {labels[id]}
                </span>
              </button>
            )
          })}
        </>
      )}
    </WideStage>
  ))
