import { soundDesk, whenAllowed } from './desk.ts'

/**
 * Single sounds out of public/sfx, rendered by scripts/build-sounds.ts. The
 * common ones have several takes, so a broadside or a melee never repeats itself.
 */
const TAKES = {
  cannon: ['cannon-1', 'cannon-2', 'cannon-3'],
  grapeShot: ['grape-shot'],
  chainShot: ['chain-shot'],
  musket: ['musket-1', 'musket-2'],
  pistol: ['pistol-1', 'pistol-2'],
  clang: ['clang-1', 'clang-2', 'clang-3'],
  slash: ['slash-1', 'slash-2'],
  drawSword: ['draw-sword'],
  hullHit: ['hull-hit-1', 'hull-hit-2'],
  sailHit: ['sail-hit'],
  grapeHit: ['grape-hit'],
  splash: ['splash-1', 'splash-2'],
  roar: ['roar'],
  cheer: ['cheer'],
  fall: ['fall'],
  grapple: ['grapple'],
  patching: ['patching'],
  sinking: ['sinking'],
  storm: ['storm'],
  door: ['door'],
} as const satisfies Record<string, readonly string[]>

export type SoundId = keyof typeof TAKES

/** Every file of public/sfx the game plays through the desk. */
export const SOUND_FILES: readonly string[] = Object.values(TAKES).flat()

/** A sound to be made: how loud (1 is close by), how soon, from which side (-1 left, 1 right). */
export type Cue = { sound: SoundId; volume?: number; delay?: number; pan?: number }

/** What a battle needs at hand before the first shot. */
export const BATTLE_SOUNDS = [
  'cannon',
  'grapeShot',
  'chainShot',
  'musket',
  'pistol',
  'clang',
  'slash',
  'drawSword',
  'hullHit',
  'sailHit',
  'grapeHit',
  'splash',
  'roar',
  'cheer',
  'fall',
  'grapple',
  'patching',
  'sinking',
] as const satisfies readonly SoundId[]

const buffers = new Map<string, Promise<AudioBuffer | undefined>>()

/** Fetches and decodes a sound file of public/; undefined when it cannot be had. */
export const fetchSound = async (audio: AudioContext, path: string): Promise<AudioBuffer | undefined> => {
  try {
    const answer = await fetch(`${import.meta.env.BASE_URL}${path}`)
    if (!answer.ok) return undefined
    return await audio.decodeAudioData(await answer.arrayBuffer())
  } catch {
    // Offline or not decodable: the game goes on without this sound.
    return undefined
  }
}

const load = (audio: AudioContext, file: string): Promise<AudioBuffer | undefined> => {
  const known = buffers.get(file)
  if (known) return known
  const loading = fetchSound(audio, `sfx/${file}.mp3`).then((buffer) => {
    // A failed one is asked for again next time.
    if (!buffer) buffers.delete(file)
    return buffer
  })
  buffers.set(file, loading)
  return loading
}

/** Has the sounds ready before they are needed. */
export const prepareSounds = (sounds: readonly SoundId[]): void =>
  whenAllowed(() => {
    const desk = soundDesk()
    if (desk) for (const sound of sounds) for (const file of TAKES[sound]) void load(desk.audio, file)
  })

/** A sound that had to be fetched first and comes later than this no longer fits what is on the screen. */
const TOO_LATE_SECONDS = 0.6

export const playSound = ({ sound, volume = 1, delay = 0, pan = 0 }: Cue): void => {
  const desk = soundDesk()
  if (!desk || volume <= 0.02) return
  const { audio, out } = desk
  const at = audio.currentTime + delay
  const takes = TAKES[sound]
  const file = takes[Math.floor(Math.random() * takes.length)] ?? takes[0]
  void load(audio, file).then((buffer) => {
    if (!buffer || audio.currentTime > at + TOO_LATE_SECONDS) return
    const player = audio.createBufferSource()
    player.buffer = buffer
    player.playbackRate.value = 0.95 + Math.random() * 0.1
    const gain = audio.createGain()
    gain.gain.value = Math.min(1.2, volume) * 0.7
    const side = audio.createStereoPanner()
    side.pan.value = Math.max(-1, Math.min(1, pan))
    player.connect(gain).connect(side).connect(out)
    player.start(Math.max(audio.currentTime, at))
  })
}
