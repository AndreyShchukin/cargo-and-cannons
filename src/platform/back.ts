/** The key presses made out of the phone's Back button, told apart from a keyboard's Escape. */
const backPresses = new WeakSet<Event>()

export const isBackPress = (event: Event): boolean => backPresses.has(event)

/**
 * The phone's Back button does what Escape does on a computer: closes the
 * topmost window or goes a step back. Whoever answers calls
 * `preventDefault`; false means there was nothing to close.
 */
export const pressBack = (): boolean => {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  backPresses.add(event)
  // A native dialog keeps the focus trap, but a tap on its text leaves the focus on the page.
  const openDialogs = document.querySelectorAll('dialog[open]')
  const target = openDialogs[openDialogs.length - 1] ?? document.activeElement ?? document.body
  target.dispatchEvent(event)
  return event.defaultPrevented
}
