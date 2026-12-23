/** Lightweight Arabic / Egyptian text helpers for the rule-based engine. */

const TASHKEEL = /[\u064B-\u0652\u0670\u0640]/g

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(TASHKEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // "جداااا" → "جدا", "loooool" → "lol"
    .replace(/(.)\1{2,}/g, '$1')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function wordCount(input: string): number {
  const n = normalize(input)
  return n ? n.split(' ').length : 0
}

/** Splits on punctuation, new lines and common Egyptian contrast markers. */
export function splitClauses(input: string): string[] {
  return input
    .split(/[.!?؟،,;\n]+|\s(?=بس\s|لكن\s|ونفسي\s|و نفسي\s|وعايز\s|و عايز\s|وبتمني\s)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1)
}

/** True when the normalized text contains the normalized keyword. */
export function has(normText: string, keyword: string): boolean {
  return normText.includes(normalize(keyword))
}

export function countHits(normText: string, keywords: string[]): number {
  let hits = 0
  for (const k of keywords) if (has(normText, k)) hits++
  return hits
}

/** Returns the original clause that contains one of the keywords, shortened to maxWords. */
export function findClause(original: string, keywords: string[], maxWords = 14): string | undefined {
  for (const clause of splitClauses(original)) {
    const norm = normalize(clause)
    if (keywords.some((k) => has(norm, k))) return shorten(clause, maxWords)
  }
  return undefined
}

export function shorten(text: string, maxWords: number): string {
  const words = text.replace(/\s+/g, ' ').trim().split(' ')
  if (words.length <= maxWords) return words.join(' ')
  return words.slice(0, maxWords).join(' ') + '…'
}

/** Small deterministic hash so the same answers always pick the same variant. */
export function seedOf(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function pick<T>(items: T[], seed: number, salt = 0): T {
  return items[(seed + salt * 7919) % items.length]
}

/** Resolves "{masculine|feminine}" markers in templates. */
export function genderize(text: string, female: boolean): string {
  return text.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, m: string, f: string) => (female ? f : m))
}

const FEMININE_MARKERS = [
  'عايزة', 'مش عارفة', 'خايفة', 'مبسوطة', 'صريحة', 'حاسة', 'فخورة', 'ملتزمة', 'مستعدة', 'متأكدة',
  'كنت تعبانة', 'صبورة', 'مخلصة', 'زعلانة', 'مشغولة', 'قريبة'
]

/** Guesses feminine self-reference from the participant's own words (used when gender is not set). */
export function looksFeminine(text: string): boolean {
  const n = normalize(text)
  return FEMININE_MARKERS.some((m) => n.includes(normalize(m)))
}
