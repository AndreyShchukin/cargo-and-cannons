let answer: boolean | undefined

/** Whether this browser can draw in 3D at all; asked once, before any money is staked. */
export const canDraw3D = (): boolean => {
  if (answer !== undefined) return answer
  try {
    const context = document.createElement('canvas').getContext('webgl2')
    answer = context !== null
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    answer = false
  }
  return answer
}
