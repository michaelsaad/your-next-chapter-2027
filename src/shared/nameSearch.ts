import { normalize } from './ai/arabic'

const plain = (s: string): string =>
  normalize(s).replace(/ڤ/g, 'ف').replace(/پ/g, 'ب').replace(/[چگ]/g, 'ج').replace(/ء/g, '')

const LATIN: [RegExp, string][] = [
  [/sh/g, 'ش'], [/kh/g, 'خ'], [/gh/g, 'ج'], [/ph/g, 'ف'], [/th/g, 'ت'],
  [/[vf]/g, 'ف'], [/[bp]/g, 'ب'], [/[gj]/g, 'ج'], [/[ckq]/g, 'ك'], [/x/g, 'كس'], [/s/g, 'س'], [/z/g, 'ز'],
  [/t/g, 'ت'], [/d/g, 'د'], [/r/g, 'ر'], [/l/g, 'ل'], [/m/g, 'م'], [/n/g, 'ن'], [/[a-z]/g, '']
]
const ALIKE: Record<string, string> = { ق: 'ك', ص: 'س', ث: 'ت', ط: 'ت', ض: 'د', ذ: 'ز', ظ: 'ز', غ: 'ج' }

/** The consonants of a word, so «نيفن», «نڤين» and "Neveen" come out the same. */
const bones = (word: string): string => {
  let w = word
  for (const [from, to] of LATIN) w = w.replace(from, to)
  return w.replace(/[اويهحع]/g, '').replace(/./g, (c) => ALIKE[c] ?? c).replace(/(.)\1+/g, '$1')
}

/** «ch» is ش in some names and ك in others (Michael). */
const skeletons = (query: string): string[][] => {
  const q = plain(query)
  return [...new Set([q.replace(/ch/g, 'sh'), q.replace(/ch/g, 'k')])].map((s) => s.split(' ').map(bones).filter(Boolean))
}

/** People whose name matches what was typed; only when nobody does, those whose name sounds like it. */
export function searchNames<T extends { name: string }>(people: T[], query: string): T[] {
  const q = plain(query)
  if (!q) return people
  const exact = people.filter((p) => plain(p.name).includes(q))
  if (exact.length) return exact
  const wanted = skeletons(query).filter((w) => w.join('').length >= 2)
  return people.filter((p) => {
    const words = plain(p.name).split(' ').map(bones)
    return wanted.some((ws) => ws.every((w) => words.some((n) => n.startsWith(w))))
  })
}
