export type Insets = { top: number; right: number; bottom: number; left: number }

/** How much of each edge the clock, the camera's cut-out and the system's bars take, in pixels. */
export const safeInsets = (): Insets => {
  const probe = document.createElement('div')
  probe.className = 'pointer-events-none invisible fixed safe-p-0'
  document.body.append(probe)
  const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(probe)
  probe.remove()
  return {
    top: parseFloat(paddingTop) || 0,
    right: parseFloat(paddingRight) || 0,
    bottom: parseFloat(paddingBottom) || 0,
    left: parseFloat(paddingLeft) || 0,
  }
}
