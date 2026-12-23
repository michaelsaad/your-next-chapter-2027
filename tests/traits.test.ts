import { expect, it } from 'vitest'
import { genderize } from '@shared/ai/arabic'
import { WORDS } from '@shared/ai/insight'
import { privateWord } from '@shared/ai/publicSafe'
import { TRAITS } from '@shared/ai/traits'

it('has forty different notes, each safe to print for a man or a woman', () => {
  expect(TRAITS).toHaveLength(40)
  for (const k of ['id', 'say', 'strength', 'watch', 'direction', 'title', 'motto'] as const) expect(new Set(TRAITS.map((t) => t[k])).size).toBe(40)
  for (const t of TRAITS) {
    expect(WORDS).toHaveProperty(t.word)
    for (const f of [true, false]) {
      const text = genderize([t.say, t.strength, t.watch, t.direction].join(' . '), f)
      expect(text).not.toMatch(/[{}|]/)
      expect(privateWord(text), t.id).toBeUndefined()
    }
  }
})
