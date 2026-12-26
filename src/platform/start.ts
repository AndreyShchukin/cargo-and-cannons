import { App } from '@capacitor/app'
import { Preferences } from '@capacitor/preferences'
import { REGATTA_KEY } from '../state/regattaBook.ts'
import { BACKUP_KEY, SAVE_KEY, setOwnStorage } from '../state/save.ts'
import { setAway } from './app.ts'
import { pressBack } from './back.ts'
import { openNativeStorage } from './nativeStorage.ts'

/** Ties the game to the phone; the first screen waits until the saves are read. */
export const startApp = async (): Promise<void> => {
  void App.addListener('pause', () => setAway(true))
  void App.addListener('resume', () => setAway(false))
  document.addEventListener('visibilitychange', () => setAway(document.hidden))
  // Listening here takes Back over from the system on Android. With nothing left to close
  // the app is put away, not shut: the game is still there on return.
  void App.addListener('backButton', () => {
    if (!pressBack()) void App.minimizeApp()
  })
  try {
    const old = { storage: localStorage, keys: [BACKUP_KEY, SAVE_KEY, REGATTA_KEY] }
    setOwnStorage(await openNativeStorage(Preferences, old))
  } catch {
    // The start screen says that progress may not be kept.
    setOwnStorage(undefined)
  }
}
