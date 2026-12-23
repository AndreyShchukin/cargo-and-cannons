/**
 * Renders the sounds of the places into public/ambience/*.mp3 and the single
 * sounds (battle, storm, door) into public/sfx/*.mp3 out of the recordings in
 * scripts/sounds/source. Needs ffmpeg on the PATH.
 *
 *   node scripts/build-sounds.ts [file]
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { toWav } from './music/synth.ts'
import { AMBIENCES, renderAmbience } from './sounds/ambience.ts'
import { EFFECTS, renderEffect } from './sounds/effects.ts'

const only = process.argv[2]
const work = mkdtempSync(join(tmpdir(), 'sounds-'))

const write = (folder: string, file: string, samples: Float32Array, bitrate: string) => {
  const dir = join(import.meta.dirname, '..', 'public', folder)
  mkdirSync(dir, { recursive: true })
  const wav = join(work, `${file}.wav`)
  writeFileSync(wav, toWav(samples))
  const mp3 = join(dir, `${file}.mp3`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-b:a', bitrate, mp3])
  console.log(`${folder}/${file}: ${Math.round(statSync(mp3).size / 1024)} KB`)
}

for (const place of AMBIENCES)
  if (!only || place.file === only) write('ambience', place.file, renderAmbience(place), '56k')
for (const effect of EFFECTS)
  if (!only || effect.file === only) write('sfx', effect.file, renderEffect(effect), '64k')
rmSync(work, { recursive: true })
