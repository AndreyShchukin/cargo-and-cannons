/**
 * Renders the background music into public/music/*.mp3 and the coin sounds
 * into public/sfx/*.mp3 (mono, small enough for a phone). Needs ffmpeg on the PATH.
 *
 *   node scripts/build-music.ts [file]
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { coins, render, SAMPLE_RATE, toWav } from './music/synth.ts'
import { arrange, TUNES } from './music/tunes.ts'

const outDir = join(import.meta.dirname, '..', 'public', 'music')
mkdirSync(outDir, { recursive: true })
const work = mkdtempSync(join(tmpdir(), 'music-'))
const only = process.argv[2]

for (const tune of TUNES) {
  if (only && tune.file !== only) continue
  const samples = render(arrange(tune), tune.seed)
  const wav = join(work, `${tune.file}.wav`)
  writeFileSync(wav, toWav(samples))
  const mp3 = join(outDir, `${tune.file}.mp3`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-b:a', '48k', mp3])
  const seconds = Math.round(samples.length / SAMPLE_RATE)
  console.log(`${tune.file}: ${seconds} s, ${Math.round(statSync(mp3).size / 1024)} KB`)
}
const sfxDir = join(import.meta.dirname, '..', 'public', 'sfx')
mkdirSync(sfxDir, { recursive: true })
for (const [file, count, seed] of [
  ['coins-few', 3, 7],
  ['coins-many', 9, 19],
] as const) {
  if (only && file !== only) continue
  const wav = join(work, `${file}.wav`)
  writeFileSync(wav, toWav(coins(count, seed)))
  const mp3 = join(sfxDir, `${file}.mp3`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-b:a', '64k', mp3])
  console.log(`${file}: ${Math.round(statSync(mp3).size / 1024)} KB`)
}
rmSync(work, { recursive: true })
