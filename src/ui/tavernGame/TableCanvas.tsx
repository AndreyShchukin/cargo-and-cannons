import type { PointerEvent } from 'react'
import type { TableHandle } from './useTable3D.ts'

/** A place on the canvas, in CSS pixels from its corner. */
export type CanvasSpot = { x: number; y: number }

type TableCanvasProps = {
  handle: TableHandle<unknown>
  onDown?: (at: CanvasSpot) => void
  onMove?: (at: CanvasSpot) => void
  onUp?: (at: CanvasSpot) => void
  onCancel?: () => void
}

/** The picture itself, and a word in its place until it is there. */
export const TableCanvas = ({ handle, onDown, onMove, onUp, onCancel }: TableCanvasProps) => {
  const { canvas, table, isBroken } = handle
  const spotOf = (event: PointerEvent<HTMLCanvasElement>): CanvasSpot => {
    const box = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  return (
    <>
      <canvas
        ref={canvas}
        onPointerDown={(event) => {
          if (!event.isPrimary) return
          // The finger may leave the canvas while drawing back.
          if (onUp) event.currentTarget.setPointerCapture(event.pointerId)
          onDown?.(spotOf(event))
        }}
        onPointerMove={(event) => event.isPrimary && onMove?.(spotOf(event))}
        onPointerUp={(event) => event.isPrimary && onUp?.(spotOf(event))}
        onPointerCancel={onCancel}
        className="absolute inset-0 h-full w-full"
      />
      {table === undefined && (
        <p className="absolute inset-0 flex items-center justify-center p-8 text-center font-serif text-lg text-amber-100/90 italic">
          {isBroken
            ? 'Стіл не вдалося намалювати: браузер не показує 3D. Партію збережено; спробуй оновити сторінку або інший браузер.'
            : 'Моряк готує стіл…'}
        </p>
      )}
    </>
  )
}
