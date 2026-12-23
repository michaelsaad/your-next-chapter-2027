import { readdirSync, readFileSync } from 'node:fs'
import { it } from 'vitest'
import { WhisperSpeech } from '../src/main/services/speech'

// Real recordings, on this computer only: WAVS=<folder of 16 kHz wavs> npx vitest run tests/speech-real.test.ts
const dir = process.env.WAVS
it.skipIf(!dir)('writes real recordings', async () => {
  const s = new WhisperSpeech('whisper')
  s.start()
  for (let i = 0; i < 60 && !(await s.ready()); i++) await new Promise((r) => setTimeout(r, 500))
  for (const f of readdirSync(dir!).filter((x) => x.endsWith('.wav')).sort()) {
    const b = readFileSync(`${dir}/${f}`)
    const t = Date.now()
    const r = await s.transcribe(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)
    console.log(f, `${Date.now() - t}ms`, r.ok ? r.text : r.reason)
  }
  s.stop()
}, 90_000)
