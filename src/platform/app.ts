/**
 * What the phone app needs beyond the website. The app is built with
 * `--mode app`; the website's build drops everything behind IS_APP.
 */
export const IS_APP = import.meta.env.MODE === 'app'

type Listener = (isAway: boolean) => void

const listeners = new Set<Listener>()
let away = false

/** The app was put away (another app, a locked screen) or came back. The website never says so. */
export const setAway = (isAway: boolean) => {
  if (isAway === away) return
  away = isAway
  listeners.forEach((listener) => listener(isAway))
}

export const isAway = (): boolean => away

/** Calls `listener` when the app is put away or comes back. */
export const onAwayChange = (listener: Listener): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
