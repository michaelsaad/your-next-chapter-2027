import { expect, it } from 'vitest'
import { HINT, dropHint, WhisperSpeech, cleanTranscript } from '../src/main/services/speech'

it('cleans the transcript without touching real words', () => {
  expect(cleanTranscript(' [موسيقى] أنا كنت\n عايز أسافر. ')).toBe('أنا كنت عايز أسافر.')
  expect(cleanTranscript('ترجمة نانسي قنقر')).toBe('')
  expect(cleanTranscript('بشتغل في ترجمة')).toBe('بشتغل في ترجمة')
})
it('says so when the speech tool is not installed', async () => {
  expect(await new WhisperSpeech('C:/no/such/folder').transcribe(new ArrayBuffer(0))).toMatchObject({ ok: false, reason: 'unavailable' })
})

it('never keeps the hint that Whisper repeats over silence', () => {
  expect(dropHint(HINT)).toBe('')
  expect(dropHint('هبقى شفيق النهارده نزلت أشتري عيش وجبنة، والبياع قاللي')).toBe('هبقى شفيق')
  expect(dropHint('هبقى بسيط في سبونج بوب، أو أيرون مان')).toBe('هبقى بسيط في سبونج بوب، أو أيرون مان')
})
