/**
 * The game's background tunes. Every melody and bass here was public property
 * long before 1650: Greensleeves (England, c. 1580) and the grounds that
 * 16th-century players improvised divisions over (folia, romanesca,
 * passamezzo antico and moderno, ciaccona, bergamasca, canario, the falling
 * bass of the passacaglia). La Mantovana follows a dance tune sung in Italy
 * around 1600. The themes over the grounds, the pieces named after harbours
 * and taverns, and all the divisions are written for this game, in the style
 * of the time.
 *
 * Melody notation: "D5:2 E5:1 z:1 |" is pitch:beats, z is a rest, bars are
 * only for the eye. Chords are one per bar, or two split by "-".
 */
import { makeRandom, type Instrument, type Note } from './synth.ts'

type Event = { pitch: number | null; beats: number }

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

const parsePitch = (text: string): number => {
  const match = /^([A-G])(#|b)?(\d)$/.exec(text)
  if (!match) throw new Error(`bad pitch ${text}`)
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0
  return 12 * (Number(match[3]) + 1) + LETTERS[match[1]!]! + accidental
}

const parseMelody = (text: string): Event[] =>
  text
    .split(/\s+/)
    .filter((token) => token && token !== '|')
    .map((token) => {
      const [pitch, beats] = token.split(':')
      return { pitch: pitch === 'z' ? null : parsePitch(pitch!), beats: Number(beats) }
    })

type Chord = { root: number; tones: number[] }

const parseChord = (name: string): Chord => {
  const match = /^([A-G])(#|b)?(m?)$/.exec(name)
  if (!match) throw new Error(`bad chord ${name}`)
  const root = (LETTERS[match[1]!]! + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0) + 12) % 12
  const third = match[3] ? 3 : 4
  return { root, tones: [root, (root + third) % 12, (root + 7) % 12] }
}

/** Chords with their start beat and length, from one entry per bar. */
const chordTimeline = (bars: string[], beatsPerBar: number) =>
  bars.flatMap((bar, index) => {
    const parts = bar.split('-')
    const each = beatsPerBar / parts.length
    return parts.map((name, part) => ({
      chord: parseChord(name),
      start: index * beatsPerBar + part * each,
      beats: each,
    }))
  })

type Timeline = ReturnType<typeof chordTimeline>

const chordAt = (timeline: Timeline, beat: number): Chord =>
  (
    timeline.find((c) => beat >= c.start - 1e-6 && beat < c.start + c.beats - 1e-6) ??
    timeline[timeline.length - 1]!
  ).chord

/** The key's scale, bent so the chord's own tones (a raised leading note) fit. */
const scaleFor = (key: number[], chord: Chord): number[] => {
  let scale = [...key]
  for (const tone of chord.tones) {
    if (!scale.includes(tone)) {
      scale = scale.filter((pc) => pc !== (tone + 11) % 12)
      scale.push(tone)
    }
  }
  return scale
}

const stepInScale = (pitch: number, direction: 1 | -1, scale: number[]): number => {
  let next = pitch + direction
  while (!scale.includes(((next % 12) + 12) % 12)) next += direction
  return next
}

const scaleDistance = (from: number, to: number, scale: number[]): number => {
  if (from === to) return 0
  const direction = to > from ? 1 : -1
  let steps = 0
  let pitch = from
  while (direction > 0 ? pitch < to : pitch > to) {
    pitch = stepInScale(pitch, direction, scale)
    steps++
  }
  return steps * direction
}

/**
 * Divisions: each long note of the theme broken into quick notes that wander
 * by step and arrive at the next theme note, as players did on a ground.
 */
const divide = (
  theme: Event[],
  options: {
    unit: number
    chance: number
    key: number[]
    timeline: Timeline
    seed: number
    low: number
    high: number
  },
): Event[] => {
  const random = makeRandom(options.seed)
  const out: Event[] = []
  let beat = 0
  theme.forEach((event, index) => {
    const next = theme.slice(index + 1).find((e) => e.pitch !== null)?.pitch ?? event.pitch
    const slots = Math.round(event.beats / options.unit)
    if (event.pitch === null || next === null || slots < 2 || random() > options.chance) {
      out.push(event)
      beat += event.beats
      return
    }
    let pitch = event.pitch
    out.push({ pitch, beats: options.unit })
    for (let slot = 1; slot < slots; slot++) {
      const scale = scaleFor(options.key, chordAt(options.timeline, beat + slot * options.unit))
      const left = slots - slot
      const distance = scaleDistance(pitch, next, scale)
      const toward: 1 | -1 = distance > 0 ? 1 : distance < 0 ? -1 : random() < 0.5 ? 1 : -1
      let move: number
      if (Math.abs(distance) >= left) move = stepInScale(pitch, toward, scale)
      else {
        const roll = random()
        if (roll < 0.5) move = stepInScale(pitch, toward, scale)
        else if (roll < 0.8) move = stepInScale(pitch, toward === 1 ? -1 : 1, scale)
        else move = stepInScale(stepInScale(pitch, toward, scale), toward, scale)
      }
      if (move < options.low || move > options.high) move = stepInScale(pitch, toward, scale)
      pitch = move
      out.push({ pitch, beats: options.unit })
    }
    beat += event.beats
  })
  return out
}

/** Places a chord's tones in a range, lowest first. */
const voicing = (chord: Chord, low: number, high: number): number[] => {
  const pitches: number[] = []
  for (let p = low; p <= high; p++) if (chord.tones.includes(p % 12)) pitches.push(p)
  return pitches
}

/** A jig counts six quick beats to the bar, felt as two. */
type Style = 'pavan' | 'galliard' | 'dance' | 'jig'

type Section = {
  melody: 'theme' | { unit: number; chance: number; seed: number }
  instrument: Instrument
  /** Transpose the melody by octaves for this section. */
  octave?: number
  accompany?: boolean
  viol?: boolean
  drum?: boolean
  soft?: boolean
}

export type Tune = {
  file: string
  title: string
  bpm: number
  beatsPerBar: number
  style: Style
  key: number[]
  chords: string[]
  /** The chord held at the very end, when the ground itself does not come home. */
  final?: string
  theme: string
  sections: Section[]
  seed: number
}

const MINOR = (tonic: number) => [0, 2, 3, 5, 7, 8, 10].map((s) => (tonic + s) % 12)
const MAJOR = (tonic: number) => [0, 2, 4, 5, 7, 9, 11].map((s) => (tonic + s) % 12)

/** Lute and viol under the tune, and a tabor for the dances. */
const accompaniment = (
  tune: Tune,
  timeline: Timeline,
  section: Section,
  offset: number,
  beat: number,
): Note[] => {
  const notes: Note[] = []
  const add = (
    time: number,
    length: number,
    midi: number,
    instrument: Instrument,
    velocity: number,
  ) =>
    notes.push({ time: (offset + time) * beat, length: length * beat, midi, instrument, velocity })
  const soft = section.soft ? 0.7 : 1
  for (const { chord, start, beats } of timeline) {
    const bass = voicing(chord, 40, 51).find((p) => p % 12 === chord.root)!
    const strum = voicing(chord, 55, 67).slice(0, 3)
    const strike = (at: number, velocity: number) =>
      strum.forEach((p, i) => add(at + i * 0.025, 1, p, 'lute', velocity * soft * 0.55))
    if (section.accompany !== false) {
      add(start, beats, bass, 'lute', 0.9 * soft)
      if (tune.style === 'pavan') {
        for (let b = 0; b < beats; b += 2)
          strike(start + b + (b === 0 ? 0.04 : 0), b === 0 ? 0.8 : 0.6)
        if (beats >= 4) add(start + 3, 1, bass + 7, 'lute', 0.5 * soft)
      } else if (tune.style === 'galliard') {
        for (let b = 1; b < beats; b++) strike(start + b, 0.6)
      } else if (tune.style === 'jig') {
        for (let b = 2; b < beats; b += 3) strike(start + b, 0.55)
        if (beats >= 6) add(start + 3, 2, bass + 7, 'lute', 0.6 * soft)
      } else {
        for (let b = 1; b < beats; b += 2) strike(start + b, 0.6)
        if (beats >= 4) add(start + 2, 1, bass + 7, 'lute', 0.6 * soft)
      }
    }
    if (section.viol)
      add(start, beats - 0.05, bass - 12 >= 36 ? bass - 12 : bass, 'viol', 0.9 * soft)
    if (section.drum && tune.style === 'jig') {
      for (let b = 0; b < beats; b += 3) {
        add(start + b, 0.2, 0, 'tabor', b === 0 ? 0.9 : 0.6)
        add(start + b + 2, 0.2, 0, 'tabor', 0.35)
      }
    } else if (section.drum) {
      for (let b = 0; b < beats; b++) add(start + b, 0.2, 0, 'tabor', b === 0 ? 0.9 : 0.45)
      if (tune.style === 'dance') add(start + beats - 0.5, 0.2, 0, 'tabor', 0.35)
    }
  }
  return notes
}

/** All the notes of a tune, in seconds. */
export const arrange = (tune: Tune): Note[] => {
  const beat = 60 / tune.bpm
  const timeline = chordTimeline(tune.chords, tune.beatsPerBar)
  const theme = parseMelody(tune.theme)
  const themeBeats = theme.reduce((sum, e) => sum + e.beats, 0)
  const expected = tune.chords.length * tune.beatsPerBar
  if (Math.abs(themeBeats - expected) > 1e-6) {
    throw new Error(`${tune.file}: theme has ${themeBeats} beats, chords ${expected}`)
  }
  const notes: Note[] = []
  tune.sections.forEach((section, index) => {
    const offset = index * expected
    const shift = 12 * (section.octave ?? 0)
    const melody =
      section.melody === 'theme'
        ? theme
        : divide(theme, {
            ...section.melody,
            seed: tune.seed * 31 + section.melody.seed,
            key: tune.key,
            timeline,
            low: 62 - shift,
            high: 86 - shift,
          })
    let at = 0
    for (const event of melody) {
      if (event.pitch !== null) {
        const lute = section.instrument === 'lute'
        notes.push({
          time: (offset + at) * beat,
          length: event.beats * beat * (lute ? 1 : 0.92),
          midi: event.pitch + shift,
          instrument: section.instrument,
          velocity: (lute ? 0.8 : 1) * (section.soft ? 0.75 : 1),
        })
      }
      at += event.beats
    }
    notes.push(...accompaniment(tune, timeline, section, offset, beat))
  })
  // A last chord, held.
  const last = tune.final ? parseChord(tune.final) : timeline[timeline.length - 1]!.chord
  const end = tune.sections.length * expected * beat
  const bass = voicing(last, 40, 51).find((p) => p % 12 === last.root)!
  notes.push({ time: end, length: 2.5, midi: bass, instrument: 'lute', velocity: 0.8 })
  voicing(last, 55, 67)
    .slice(0, 3)
    .forEach((p, i) =>
      notes.push({ time: end + 0.06 * i, length: 2.5, midi: p, instrument: 'lute', velocity: 0.5 }),
    )
  return notes
}

const C = 0
const D = 2
const F = 5
const G = 7
const A = 9

export const TUNES: Tune[] = [
  {
    file: 'greensleeves',
    title: 'Greensleeves (Англія, бл. 1580)',
    bpm: 96,
    beatsPerBar: 3,
    style: 'galliard',
    key: MINOR(A),
    seed: 11,
    // Starts on the first full bar; the pickup is folded into bar 16.
    chords: [
      'Am',
      'C',
      'G',
      'Em',
      'Am',
      'Am',
      'E',
      'E',
      'Am',
      'C',
      'G',
      'Em',
      'Am',
      'E',
      'Am',
      'Am',
      'C',
      'C',
      'G',
      'Em',
      'Am',
      'Am',
      'E',
      'E',
      'C',
      'C',
      'G',
      'Em',
      'Am',
      'E',
      'Am',
      'Am',
    ],
    theme: `
      C5:2 D5:1 | E5:1.5 F5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1 |
      C5:2 A4:1 | A4:1.5 G#4:0.5 A4:1 | B4:2 G#4:1 | E4:2 A4:1 |
      C5:2 D5:1 | E5:1.5 F5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1 |
      C5:1.5 B4:0.5 A4:1 | G#4:1.5 F#4:0.5 G#4:1 | A4:3 | A4:2 z:1 |
      G5:3 | G5:1.5 F#5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1 |
      C5:2 A4:1 | A4:1.5 G#4:0.5 A4:1 | B4:2 G#4:1 | E4:3 |
      G5:3 | G5:1.5 F#5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1 |
      C5:1.5 B4:0.5 A4:1 | G#4:1.5 F#4:0.5 G#4:1 | A4:3 | A4:2 A4:1 |
    `,
    sections: [
      { melody: 'theme', instrument: 'lute', soft: true },
      { melody: 'theme', instrument: 'recorder', viol: true },
      { melody: { unit: 0.5, chance: 0.6, seed: 1 }, instrument: 'lute', viol: true, soft: true },
      { melody: 'theme', instrument: 'recorder', viol: true, soft: true },
    ],
  },
  {
    file: 'romanesca',
    title: 'Павана на романеску (XVI ст.)',
    bpm: 72,
    beatsPerBar: 4,
    style: 'pavan',
    key: MINOR(G),
    seed: 23,
    chords: [
      'Bb',
      'F',
      'Gm',
      'D',
      'Bb',
      'F',
      'Gm-D',
      'Gm',
      'Bb',
      'F',
      'Gm',
      'D',
      'Eb',
      'Bb',
      'Gm-D',
      'Gm',
    ],
    theme: `
      D5:2 F5:1 D5:1 | C5:2 A4:1 C5:1 | Bb4:2 D5:1 Bb4:1 | A4:2 F#4:1 A4:1 |
      D5:1 Eb5:1 F5:1 D5:1 | C5:1.5 Bb4:0.5 A4:1 C5:1 | Bb4:2 A4:2 | G4:4 |
      F5:2 D5:1 F5:1 | F5:1 Eb5:1 C5:2 | D5:2 G5:1 D5:1 | F#5:2 D5:2 |
      Eb5:1 G5:1 Bb5:2 | F5:1.5 Eb5:0.5 D5:2 | Bb4:1 G4:1 A4:1 F#4:1 | G4:4 |
    `,
    sections: [
      { melody: 'theme', instrument: 'viol', octave: -1, soft: true },
      { melody: 'theme', instrument: 'recorder', viol: true, soft: true },
      { melody: { unit: 0.5, chance: 0.55, seed: 2 }, instrument: 'lute', viol: true, soft: true },
      {
        melody: { unit: 0.5, chance: 0.35, seed: 3 },
        instrument: 'recorder',
        viol: true,
        soft: true,
      },
    ],
  },
  {
    file: 'folia',
    title: 'Фолія (Португалія та Іспанія, XVI ст.)',
    bpm: 112,
    beatsPerBar: 3,
    style: 'galliard',
    key: MINOR(D),
    seed: 37,
    chords: [
      'Dm',
      'A',
      'Dm',
      'C',
      'F',
      'C',
      'Dm',
      'A',
      'Dm',
      'A',
      'Dm',
      'C',
      'F',
      'C',
      'Dm-A',
      'Dm',
    ],
    theme: `
      F5:2 E5:1 | E5:2 C#5:1 | D5:2 F5:1 | E5:2 C5:1 |
      F5:2 A5:1 | G5:2 E5:1 | F5:1.5 E5:0.5 D5:1 | C#5:3 |
      A5:2 F5:1 | E5:2 A4:1 | D5:2 F5:1 | G5:2 E5:1 |
      A5:1.5 G5:0.5 F5:1 | E5:2 G5:1 | F5:1 E5:1 C#5:1 | D5:3 |
    `,
    sections: [
      { melody: 'theme', instrument: 'recorder', viol: true },
      {
        melody: { unit: 0.5, chance: 0.7, seed: 4 },
        instrument: 'recorder',
        viol: true,
        drum: true,
      },
      { melody: { unit: 0.5, chance: 0.8, seed: 5 }, instrument: 'lute', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 1, seed: 6 }, instrument: 'recorder', viol: true, drum: true },
      { melody: 'theme', instrument: 'recorder', viol: true, drum: true },
    ],
  },
  {
    file: 'passamezzo-antico',
    title: 'Гальярда на пассамеццо антіко (Італія, XVI ст.)',
    bpm: 150,
    beatsPerBar: 3,
    style: 'galliard',
    key: MINOR(G),
    seed: 41,
    chords: [
      'Gm',
      'Gm',
      'F',
      'F',
      'Gm',
      'Gm',
      'D',
      'D',
      'Gm',
      'Gm',
      'F',
      'F',
      'Gm',
      'D',
      'Gm',
      'Gm',
    ],
    theme: `
      Bb4:2 C5:1 | D5:2 Bb4:1 | C5:2 A4:1 | F5:2 C5:1 |
      D5:1 C5:1 Bb4:1 | G5:2 D5:1 | F#5:2 E5:1 | D5:3 |
      G5:2 F5:1 | D5:2 Bb4:1 | C5:2 F5:1 | A5:2 F5:1 |
      Bb4:1 C5:1 D5:1 | A4:2 F#4:1 | G4:3 | G4:2 z:1 |
    `,
    sections: [
      { melody: 'theme', instrument: 'recorder', viol: true, drum: true },
      {
        melody: { unit: 0.5, chance: 0.6, seed: 7 },
        instrument: 'recorder',
        viol: true,
        drum: true,
      },
      { melody: 'theme', instrument: 'lute', viol: true },
      { melody: { unit: 0.5, chance: 0.75, seed: 8 }, instrument: 'lute', viol: true, drum: true },
      {
        melody: { unit: 0.5, chance: 0.9, seed: 9 },
        instrument: 'recorder',
        viol: true,
        drum: true,
      },
      { melody: 'theme', instrument: 'recorder', viol: true, drum: true },
    ],
  },
  {
    file: 'passamezzo-moderno',
    title: 'Танець на пассамеццо модерно (Італія, XVI ст.)',
    bpm: 116,
    beatsPerBar: 4,
    style: 'dance',
    key: MAJOR(G),
    seed: 53,
    chords: ['G', 'C', 'G', 'D', 'G', 'C', 'G-D', 'G', 'G', 'C', 'G', 'D', 'G', 'C', 'G-D', 'G'],
    theme: `
      B4:2 D5:2 | E5:2 C5:2 | D5:2 G5:2 | F#5:1 E5:1 D5:2 |
      G5:2 D5:2 | E5:2 G5:2 | D5:2 A4:2 | G4:4 |
      D5:1 B4:1 D5:1 G5:1 | E5:1 G5:1 C5:2 | B4:1 D5:1 G5:2 | A5:2 F#5:2 |
      G5:1 F#5:1 E5:1 D5:1 | C5:1 E5:1 G5:2 | B4:2 A4:2 | G4:4 |
    `,
    sections: [
      { melody: 'theme', instrument: 'recorder', drum: true },
      {
        melody: { unit: 0.5, chance: 0.7, seed: 10 },
        instrument: 'recorder',
        viol: true,
        drum: true,
      },
      { melody: { unit: 0.5, chance: 0.8, seed: 11 }, instrument: 'lute', viol: true },
      {
        melody: { unit: 0.5, chance: 0.9, seed: 12 },
        instrument: 'recorder',
        viol: true,
        drum: true,
      },
      { melody: 'theme', instrument: 'recorder', viol: true, drum: true },
    ],
  },
  {
    file: 'quiet-harbour',
    title: 'Павана «Тиха гавань»',
    bpm: 66,
    beatsPerBar: 4,
    style: 'pavan',
    key: MINOR(D),
    seed: 61,
    chords: 'Dm A Dm-Gm A F C Bb-A Dm F C Gm D Bb F Gm-A Dm'.split(' '),
    theme: `
      D5:2 F5:1 D5:1 | C#5:2 E5:2 | F5:1 D5:1 Bb4:1 G4:1 | A4:4 |
      A4:1 C5:1 F5:2 | E5:2 G5:1 E5:1 | D5:2 C#5:1 E5:1 | D5:4 |
      C5:2 A5:1 F5:1 | G5:1.5 F5:0.5 E5:2 | D5:1 Bb4:1 G5:2 | F#5:2 D5:2 |
      F5:1 D5:1 Bb5:2 | A5:1.5 G5:0.5 F5:2 | G5:1 D5:1 E5:1 C#5:1 | D5:4 |
    `,
    sections: [
      { melody: 'theme', instrument: 'lute', soft: true },
      { melody: 'theme', instrument: 'recorder', viol: true, soft: true },
      { melody: { unit: 0.5, chance: 0.5, seed: 62 }, instrument: 'lute', viol: true, soft: true },
    ],
  },
  {
    file: 'lagoon',
    title: 'Вілянела «Лагуна»',
    bpm: 92,
    beatsPerBar: 3,
    style: 'galliard',
    key: MAJOR(F),
    seed: 67,
    chords: 'F Bb F C F Bb C F Bb C Bb F Gm Bb C F'.split(' '),
    theme: `
      A4:2 C5:1 | D5:2 Bb4:1 | C5:2 A4:1 | G4:3 |
      A4:1 C5:1 F5:1 | D5:2 F5:1 | E5:2 C5:1 | F5:3 |
      F5:2 D5:1 | E5:2 C5:1 | D5:1 F5:1 Bb5:1 | A5:2 F5:1 |
      D5:2 G5:1 | F5:1 D5:1 Bb4:1 | E5:1 G5:1 E5:1 | F5:3 |
    `,
    sections: [
      { melody: 'theme', instrument: 'lute', soft: true },
      { melody: 'theme', instrument: 'recorder', viol: true, soft: true },
      { melody: { unit: 0.5, chance: 0.6, seed: 68 }, instrument: 'lute', viol: true, soft: true },
      { melody: { unit: 0.5, chance: 0.3, seed: 69 }, instrument: 'recorder', viol: true, soft: true },
    ],
  },
  {
    file: 'morning-quay',
    title: 'Алеманда «Ранок на причалі»',
    bpm: 88,
    beatsPerBar: 4,
    style: 'pavan',
    key: MAJOR(C),
    seed: 71,
    chords: 'C G Am G F C Dm-G C G Am F C F-C Dm G C'.split(' '),
    theme: `
      E5:1 D5:1 C5:1 G4:1 | D5:2 B4:2 | C5:1 B4:1 A4:1 C5:1 | B4:2 G4:2 |
      A4:1 C5:1 F5:2 | E5:1 D5:1 C5:2 | D5:1 F5:1 B4:1 D5:1 | C5:4 |
      G5:2 D5:1 B4:1 | C5:1 E5:1 A5:2 | A5:1 G5:1 F5:1 A5:1 | G5:2 E5:2 |
      F5:1 A4:1 E5:1 C5:1 | D5:1 F5:1 A4:2 | D5:1 B4:1 G4:1 F5:1 | E5:1 D5:1 C5:2 |
    `,
    sections: [
      { melody: 'theme', instrument: 'recorder', viol: true, soft: true },
      { melody: { unit: 0.5, chance: 0.6, seed: 72 }, instrument: 'lute', viol: true, soft: true },
      { melody: { unit: 0.5, chance: 0.4, seed: 73 }, instrument: 'recorder', viol: true, soft: true },
    ],
  },
  {
    file: 'passacaglia',
    title: 'Пасакалія (Іспанія та Італія, бл. 1600)',
    bpm: 100,
    beatsPerBar: 3,
    style: 'galliard',
    key: MINOR(D),
    seed: 73,
    chords: 'Dm C Bb A Dm C Bb A Dm C Bb A Dm C Bb A'.split(' '),
    final: 'Dm',
    theme: `
      D5:1.5 E5:0.5 F5:1 | E5:1.5 D5:0.5 C5:1 | D5:1.5 C5:0.5 Bb4:1 | C#5:2 A4:1 |
      F5:2 A5:1 | G5:1.5 F5:0.5 E5:1 | F5:1 D5:1 Bb4:1 | A4:1 C#5:1 E5:1 |
      A5:1.5 G5:0.5 F5:1 | G5:1 E5:1 C5:1 | F5:1.5 E5:0.5 D5:1 | E5:1.5 D5:0.5 C#5:1 |
      D5:1 F5:1 A5:1 | G5:1 C5:1 E5:1 | D5:1 F5:1 D5:1 | E5:1 C#5:1 A4:1 |
    `,
    sections: [
      { melody: 'theme', instrument: 'lute', soft: true },
      { melody: 'theme', instrument: 'fiddle', viol: true, soft: true },
      { melody: { unit: 0.5, chance: 0.7, seed: 74 }, instrument: 'lute', viol: true, soft: true },
      { melody: { unit: 0.5, chance: 0.5, seed: 75 }, instrument: 'recorder', viol: true, soft: true },
    ],
  },
  {
    file: 'mantovana',
    title: 'Ла Мантована (Італія, бл. 1600)',
    bpm: 112,
    beatsPerBar: 4,
    style: 'dance',
    key: MINOR(A),
    seed: 79,
    chords: 'Am Am Dm Am G C E Am C C F G G C E Am'.split(' '),
    theme: `
      A4:1 B4:1 C5:1 D5:1 | E5:2 E5:2 | F5:1 E5:1 F5:1 A5:1 | E5:4 |
      D5:2 D5:1 D5:1 | C5:2 C5:2 | B4:1 A4:1 B4:1 C5:1 | A4:4 |
      C5:1 D5:1 E5:1 F5:1 | G5:2 G5:2 | A5:1 G5:1 F5:1 E5:1 | D5:4 |
      D5:2 D5:1 D5:1 | C5:2 C5:2 | B4:1 A4:1 B4:1 C5:1 | A4:4 |
    `,
    sections: [
      { melody: 'theme', instrument: 'recorder', viol: true },
      { melody: 'theme', instrument: 'fiddle', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 0.7, seed: 80 }, instrument: 'lute', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 0.6, seed: 81 }, instrument: 'fiddle', viol: true, drum: true },
    ],
  },
  {
    file: 'ciaccona',
    title: 'Чакона (Іспанія, бл. 1600)',
    bpm: 138,
    beatsPerBar: 3,
    style: 'galliard',
    key: MAJOR(C),
    seed: 83,
    chords: 'C G Am F-G C G Am F-G C G Am F-G C G Am F-G'.split(' '),
    final: 'C',
    theme: `
      E5:1.5 F5:0.5 E5:1 | D5:1.5 E5:0.5 D5:1 | C5:1.5 D5:0.5 E5:1 | F5:1.5 D5:1.5 |
      G5:2 E5:1 | D5:2 G5:1 | E5:1 C5:1 A4:1 | A4:1.5 B4:1.5 |
      C5:1 E5:1 G5:1 | B4:1 D5:1 G5:1 | C5:1 E5:1 A5:1 | A5:1.5 G5:1.5 |
      G5:1.5 F5:0.5 E5:1 | D5:1.5 C5:0.5 B4:1 | C5:2 E5:1 | F5:1 E5:0.5 D5:1.5 |
    `,
    sections: [
      { melody: 'theme', instrument: 'lute', drum: true },
      { melody: 'theme', instrument: 'recorder', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 0.6, seed: 84 }, instrument: 'fiddle', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 0.8, seed: 85 }, instrument: 'lute', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 0.7, seed: 86 }, instrument: 'recorder', viol: true, drum: true },
    ],
  },
  {
    file: 'canario',
    title: 'Канаріо (Канарські острови, XVI ст.)',
    bpm: 372,
    beatsPerBar: 6,
    style: 'jig',
    key: MAJOR(G),
    seed: 89,
    chords: 'G C G D G C G D G C G D G C D G'.split(' '),
    theme: `
      B4:2 C5:1 D5:2 B4:1 | C5:2 D5:1 E5:3 | D5:2 B4:1 G4:3 | A4:2 B4:1 A4:3 |
      G4:1 A4:1 B4:1 D5:3 | E5:2 G5:1 E5:3 | D5:2 B4:1 D5:3 | F#5:2 E5:1 D5:3 |
      G5:2 F#5:1 G5:3 | E5:1 F#5:1 G5:1 C5:3 | B4:1 C5:1 D5:1 G5:3 | F#5:2 G5:1 A5:3 |
      B5:2 G5:1 D5:3 | E5:2 D5:1 C5:3 | A4:1 B4:1 C5:1 D5:2 F#4:1 | G4:6 |
    `,
    sections: [
      { melody: 'theme', instrument: 'recorder' },
      { melody: { unit: 1, chance: 0.6, seed: 90 }, instrument: 'lute', drum: true },
      { melody: 'theme', instrument: 'fiddle', viol: true, drum: true },
      { melody: { unit: 1, chance: 0.8, seed: 91 }, instrument: 'recorder', viol: true, drum: true },
      { melody: { unit: 1, chance: 0.7, seed: 92 }, instrument: 'fiddle', viol: true, drum: true },
      { melody: 'theme', instrument: 'recorder', viol: true, drum: true },
    ],
  },
  {
    file: 'open-sea',
    title: 'Бранль «Відкрите море»',
    bpm: 126,
    beatsPerBar: 4,
    style: 'dance',
    key: [2, 4, 5, 7, 9, 11, 0],
    seed: 97,
    chords: 'Dm C Dm Am Dm C Am Dm F C Dm Am Bb C Dm-Am Dm'.split(' '),
    theme: `
      D5:1 A4:1 D5:1 E5:1 | E5:1 C5:1 G4:2 | D5:1 E5:1 F5:1 D5:1 | E5:2 A4:2 |
      D5:1 A4:1 D5:1 F5:1 | G5:1 E5:1 C5:2 | E5:1 C5:1 A4:1 C5:1 | D5:4 |
      F5:1 A5:1 F5:1 C5:1 | E5:1 G5:1 E5:1 C5:1 | D5:1 F5:1 A5:2 | E5:1 C5:1 A4:2 |
      Bb4:1 D5:1 F5:2 | E5:1 G5:1 C5:2 | F5:1 D5:1 C5:1 E5:1 | D5:4 |
    `,
    sections: [
      { melody: 'theme', instrument: 'fiddle' },
      { melody: 'theme', instrument: 'recorder', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 0.7, seed: 98 }, instrument: 'fiddle', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 0.7, seed: 99 }, instrument: 'lute', viol: true, drum: true },
      { melody: 'theme', instrument: 'fiddle', viol: true, drum: true },
    ],
  },
  {
    file: 'bergamasca',
    title: 'Бергамаска (Італія, XVI ст.)',
    bpm: 132,
    beatsPerBar: 4,
    style: 'dance',
    key: MAJOR(G),
    seed: 101,
    chords: 'G-C D-G G-C D-G G-C D-G G-C D-G G-C D-G G-C D-G G-C D-G G-C D-G'.split(' '),
    theme: `
      G5:1 D5:0.5 D5:0.5 E5:1 C5:1 | D5:1 A4:1 B4:1 G4:1 |
      B4:0.5 C5:0.5 D5:1 C5:0.5 D5:0.5 E5:1 | F#5:1 D5:1 G5:2 |
      G5:0.5 F#5:0.5 G5:1 E5:0.5 F#5:0.5 G5:1 | A5:1 F#5:1 G5:1 D5:1 |
      B4:1 D5:1 E5:1 C5:1 | A4:1 F#4:1 G4:2 |
      D5:1 G5:1 G5:1 E5:1 | D5:1 F#5:1 G5:2 |
      B5:1 G5:1 C5:1 E5:1 | D5:0.5 E5:0.5 F#5:1 D5:2 |
      G5:1 B5:1 G5:0.5 A5:0.5 E5:1 | F#5:1 A5:1 B5:1 G5:1 |
      D5:0.5 C5:0.5 B4:1 C5:1 E5:1 | D5:1 F#4:1 G4:2 |
    `,
    sections: [
      { melody: 'theme', instrument: 'fiddle', drum: true },
      { melody: { unit: 0.5, chance: 0.6, seed: 102 }, instrument: 'lute', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 0.7, seed: 103 }, instrument: 'fiddle', viol: true, drum: true },
      { melody: 'theme', instrument: 'fiddle', viol: true, drum: true },
    ],
  },
  {
    file: 'full-tankard',
    title: 'Джига «Повний кухоль»',
    bpm: 360,
    beatsPerBar: 6,
    style: 'jig',
    key: MAJOR(D),
    seed: 103,
    chords: 'D D G A D D A D G D A D G D A D'.split(' '),
    theme: `
      D5:2 F#5:1 A5:2 F#5:1 | D5:1 E5:1 F#5:1 D5:3 | G5:2 F#5:1 G5:2 B5:1 | A5:2 E5:1 C#5:3 |
      D5:2 F#5:1 A5:2 F#5:1 | F#5:1 E5:1 D5:1 A4:3 | C#5:1 D5:1 E5:1 A4:2 C#5:1 | D5:6 |
      B5:2 G5:1 B5:2 G5:1 | A5:2 F#5:1 D5:3 | E5:1 F#5:1 G5:1 E5:2 C#5:1 | D5:2 E5:1 F#5:3 |
      G5:2 B5:1 D5:3 | F#5:2 A5:1 D5:3 | E5:2 C#5:1 A4:2 C#5:1 | D5:6 |
    `,
    sections: [
      { melody: 'theme', instrument: 'fiddle' },
      { melody: 'theme', instrument: 'fiddle', viol: true, drum: true },
      { melody: { unit: 1, chance: 0.6, seed: 104 }, instrument: 'recorder', viol: true, drum: true },
      { melody: { unit: 1, chance: 0.6, seed: 105 }, instrument: 'lute', drum: true },
      { melody: { unit: 1, chance: 0.7, seed: 106 }, instrument: 'fiddle', viol: true, drum: true },
      { melody: 'theme', instrument: 'fiddle', viol: true, drum: true },
    ],
  },
  {
    file: 'tavern-branle',
    title: 'Подвійний бранль (Франція, XVI ст.)',
    bpm: 120,
    beatsPerBar: 4,
    style: 'dance',
    key: MINOR(G),
    seed: 107,
    chords: 'Gm Gm F Gm-D Gm Gm F-D Gm Gm Gm F Gm-D Gm Gm F-D Gm'.split(' '),
    theme: `
      G5:1 F5:1 G5:1 D5:1 | Bb4:1 C5:1 D5:2 | C5:1 A4:1 F5:1 C5:1 | D5:1 Bb4:1 A4:2 |
      G4:1 A4:1 Bb4:1 G4:1 | D5:1 D5:1 G5:2 | F5:1 C5:1 A4:1 F#4:1 | G4:4 |
      Bb5:1 A5:1 G5:1 D5:1 | G5:2 D5:2 | F5:1 A5:1 F5:1 C5:1 | Bb4:1 D5:1 F#5:2 |
      G5:1 D5:1 Bb4:1 D5:1 | D5:1 C5:1 Bb4:2 | C5:1 F5:1 F#4:1 A4:1 | G4:4 |
    `,
    sections: [
      { melody: 'theme', instrument: 'fiddle', drum: true },
      { melody: 'theme', instrument: 'recorder', viol: true, drum: true },
      { melody: { unit: 0.5, chance: 0.6, seed: 108 }, instrument: 'lute', drum: true },
      { melody: { unit: 0.5, chance: 0.6, seed: 109 }, instrument: 'fiddle', viol: true, drum: true },
    ],
  },
]
