const ARROW_STEPS: Partial<Record<string, readonly [rows: number, cols: number]>> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

/**
 * Where an arrow key takes the cursor on a square board numbered row by row;
 * undefined for any other key. The first arrow puts it in the middle of the near side.
 */
export const movedCursor = (
  key: string,
  cursor: number | undefined,
  size: number,
): number | undefined => {
  const step = ARROW_STEPS[key]
  if (!step) return undefined
  if (cursor === undefined) return (size - 1) * size + Math.floor(size / 2)
  const within = (value: number) => Math.max(0, Math.min(size - 1, value))
  return within(Math.floor(cursor / size) + step[0]) * size + within((cursor % size) + step[1])
}
