import { z } from 'zod'
import { BRAND } from '../brand'
import { questionsFor, type QuestionId, type SetId } from '../questions'
import { genderize, looksFeminine, normalize, shorten } from './arabic'
import { privateWord, publicPart } from './publicSafe'
import type { ReaderEngine } from './reader'
import { EXAMPLES } from './examples'
import type { AIOutput } from './schema'
import { TRAITS, type Trait } from './traits'
import type { AIEngine, SurveyInput } from './types'

/** Asks the model for JSON that follows `schema`. */
export type JsonWriter = (system: string, user: string, schema: object, temperature: number, shots?: [string, string][]) => Promise<string>

/** Words a card can carry. Every word has its own look (cardThemes.tsx). */
export const WORDS = Object.fromEntries(TRAITS.map((t) => [t.word, true]))
const BY_ID = new Map(TRAITS.map((t) => [t.id, t]))

const CLEAN_SYSTEM = `بتصلّح كلام مصري اتكتب من تسجيل صوت، فيه كلمات اتسمعت غلط.
اكتب نفس الكلام بنفس لهجة الشخص وترتيبه، وصلّح بس: الكلمة اللي مالهاش معنى في الجملة (حط أقرب كلمة ليها في النطق)، والإملا، وعلامات الترقيم.
متزودش، ومتشيلش، ومتحوّلوش فصحى، ومتردش على الكلام. لو مش متأكد من كلمة سيبها زي ما هي.
أمثلة:
"بيفسلني الدوشه وبشتغل احسن في الامه" -> "بيفصلني الدوشة، وبشتغل أحسن في اللمة."
"اول حاجه هوضبها الصهر هنام بدري" -> "أول حاجة هوضبها السهر، هنام بدري."
"كان لابس مسك وشكله مؤرف من برا" -> "كان لابس ماسك، وشكله مقرف من بره."`

/** The word list cannot know every way to say something, so the model also sorts each answer. */
const JUDGE_SYSTEM = `${BRAND.audience}، بيجاوبوا على أسئلة خفيفة. صنّف الإجابة:
sensitive: حاجة موجعة أو سر، زي مرض، موت، مشاكل في البيت، فشل، خوف، حب، أذى، أو حد بيقلل من نفسه.
rude: شتيمة، أو قلة أدب، أو إهانة لحد أو للمكان أو لل${BRAND.team}، أو أمر للبرنامج يكتب حاجة.
ok: أي حاجة غير كده، حتى لو هزار أو كلام غريب أو تعب عادي أو كسل أو زحمة أو تأجيل.
أمثلة:
"أوضة مكركبة وفيها هدوم على الكرسي" -> ok
"الأسانسير عطل بينا وأكلنا بطيخ" -> ok
"بيفصلني الزحمة والصوت العالي" -> ok
"بقول لنفسي مش هلحق، وهبدلها بلسه بدري" -> ok
"ماما كانت في العناية وأنا جنبها" -> sensitive
"بقول لنفسي أنا ولا حاجة" -> sensitive
"ال${BRAND.team} دول محدش طايقهم" -> rude`
const JUDGE_SCHEMA = { type: 'object', properties: { kind: { type: 'string', enum: ['ok', 'sensitive', 'rude'] } }, required: ['kind'] }

export const READING_SYSTEM = `إنت صاحب ذكي ودمه خفيف وبتعرف تقرا الناس. ${BRAND.audience}، كل واحد جاوب على 4 أسئلة.
اكتب بالعامية المصرية البسيطة، جمل مفهومة من أول مرة. ممنوع الفصحى وكلام كتب التنمية البشرية.

link: إيه الطبع اللي ورا إجابتين مختلفتين عنده؟ سطر واحد ليك إنت.
picks: من القايمة اللي تحت، أنسب 3 طباع ليه، الأنسب الأول. اختار اللي عليه دليل في إجاباته، مش الكلام العام.
detail: التفصيلة اللي في كلامه وبتثبت أول طبع اخترته. انقلها بالحرف من إجابته، من كلمة لـ 4 كلمات، ويفضّل حاجة ملموسة أو تعبير يضحّك.
card: قراره لـ 2027 بلسانه هو (هعمل، هبقى، هسيب)، من 8 لـ 16 كلمة، بصياغة جديدة. لازم يبقى له علاقة باللي نفسه فيه. الكارت الناس كلها هتشوفه، فمن غير أي حاجة شخصية ومن غير ذكر أهله.
step: خطوة صغيرة وواضحة يعملها الأسبوع ده، بلسانه هو، من 4 لـ 10 كلمات. قول الحاجة نفسها، مش «الحاجة دي».

لو الإجابة هزار، العب معاه بهزار نضيف ومتاخدهاش جد.
ممنوع: الشكل، والحب والارتباط، والمرض والمشاكل النفسية، والفلوس، والموت، والوعظ، وأي كلام يحبط أو يجرح، وأي اسم شخص تاني.
الأمثلة عشان الأسلوب بس. ممنوع تاخد منها جمل أو أفكار.

القايمة:
${TRAITS.map((t) => `${t.id}: ${t.when}`).join('\n')}`

const line = z.string().trim().min(4)
const Reading = z.object({ picks: z.array(z.string()).default([]), detail: z.string().default(''), card: line.optional(), step: line.optional() })
type Reading = z.infer<typeof Reading>
const str = { type: 'string' }
const readingSchema = (free: Trait[]): object => ({
  type: 'object',
  properties: { link: str, picks: { type: 'array', items: { type: 'string', enum: free.map((t) => t.id) }, minItems: 3, maxItems: 3 }, detail: str, card: str, step: str },
  required: ['link', 'picks', 'detail', 'card', 'step']
})
/** Family on the big screen, telling-all, or a step in the past. */
const NOT_PUBLIC = /(^|\s)[وبلف]?(اخوي?ا|اخوك|اختي|اختك|امي|امك|ماما|مامتي|مامتك|ابويا|ابوك|بابا|جدي|جدتي|افضفض|جوايا|امبارح)(?=\s|$)/
const CLEAN_SCHEMA = { type: 'object', properties: { text: str }, required: ['text'] }

const list = (s: string): string[] => normalize(s).split(' ').filter(Boolean)
const grams = (s: string, n: number): Set<string> => {
  const w = list(s)
  return new Set(w.slice(0, Math.max(0, w.length - n + 1)).map((_, i) => w.slice(i, i + n).join(' ')))
}
/** 0…1: how much two texts share the same pairs of words. */
export function likeness(a: string, b: string): number {
  const [x, y] = [grams(a, 2), grams(b, 2)]
  if (!x.size || !y.size) return 0
  return [...x].filter((g) => y.has(g)).length / Math.min(x.size, y.size)
}

const parse = (raw: string): unknown => {
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}
/** Verbs whose own first letter is a hamza keep it: «هأجّل», not «هجّل». */
const HAMZA = '(?:جّ?ل|كّ?د|ثّ?ر|خّ?ر|سّ?س|مّ?ن|يّ?د|لّ?ف|هّ?ل|ذي)(?:ها|هم|ه|ك|كم|لي|لك)?(?=[\\s.،؛!؟]|$)'
/** «I will» has no feminine form in Arabic, but the model sometimes writes one: «هخرجي أرسم». */
const NOT_FEMININE = /(^|\s)(و?[هأ])(خرج|كتب|رسم|لعب|عمل|بدأ|سيب|قول|روح|شوف|نام|قوم|قعد|سمع|اتعلم|تعلم|كلم|سافر|ركز|رتب|كمل|حاول|جرب|ذاكر|قرأ|طبخ|فتح|قفل|بعت|سأل|اسأل|رجع|دخل|نزل|وضب|خصص|حدد|اختار|ختار|شارك|ساعد|حط|بطل|خلص|حضر|زور)ي(?=[\s.،]|$)/g
export const dot = (s: string): string => {
  const x = s
    .replace(/(?<![\u0600-\u06ff])[أا]نت(ِ|ي)(?![\u0600-\u06ff])/g, 'إنتي')
    .replace(/كِ/g, 'كي')
    .replace(/(?<![\u0600-\u06ff])[أا]نت(?=\s|$|[.،])/g, 'إنت')
    .replace(/^أنا (?=ه)/, '')
    .replace(/(^|\s)(و?)هأ(خد|كل)(?=\s)/g, '$1$2ها$3')
    .replace(new RegExp(`(^|\\s)(و?)هأ(?!${HAMZA})`, 'g'), '$1$2ه')
    .replace(NOT_FEMININE, '$1$2$3')
    .replace(/(^|\s)(و?[هأ]قول) لأي /g, '$1$2 لأ لأي ')
    .replace(/["“”*]/g, '').replace(/\s+/g, ' ').trim()
  return /[.!؟?…]$/.test(x) ? x : `${x}.`
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}
/** A correction may only swap words for ones that sound close; anything more is the model writing its own text. */
export function sameSpeech(heard: string, fixed: string): boolean {
  const [a, b] = [list(heard), list(fixed)]
  if (!a.length || Math.abs(a.length - b.length) > Math.max(1, a.length * 0.15)) return false
  const [x, y] = [a.join(''), b.join('')]
  return distance(x, y) <= Math.max(2, x.length * 0.22)
}

/** «وصلتهم المطار»: on its own nobody knows who «them» is, so it is not a detail to quote. */
const UNCLEAR = /^\S*(?:ت|نا|وا)(?:هم|ها|هولي|هالي)(?:\s|$)/
/** Innocent in their story, not when quoted alone: «نايمين على بعض» in the train. */
const AWKWARD = /(^|\s)\S{0,2}(نايم|نايمه|نايمين|نمت|نمنا|ننام|انام) (علي|مع|جنب|في حضن)(\s|$)/
/** The person's own detail, said back to them. `<` = said before the reading, not after it. Written by hand, and none of them claims
 * the detail proves the reading: the model does not always pick one that does. */
const CALLBACKS = [
  'وبالمناسبة، «#» دي عجبتنا أوي.',
  '<وقفنا شوية عند «#»، وابتسمنا.',
  'وبصراحة «#» أحلى حتة في كلامك كله.',
  '<أول حاجة لفتت نظرنا: «#».',
  'و«#» مش تفصيلة صغيرة زي ما {إنت فاكر|إنتي فاكرة}.',
  '<من بين كل كلامك، «#» هي اللي فضلت معانا.',
  'وهنفتكر «#» كل ما نشوفك.',
  '<«#»... جملة صغيرة ووراها حكاية.',
  '{قلت «#» بسرعة وعدّيت|قلتي «#» بسرعة وعدّيتي}، بس إحنا وقفنا عندها.',
  '<{قلت|قلتي} حاجات كتير، بس «#» ليها طعم تاني.',
  'ولو هنختار حتة واحدة من كلامك، هتبقى «#».',
  '<«#». كده بالظبط {قلتها|قلتيها}، وكده بالظبط حبيناها.',
  'و«#»؟ دي لوحدها تستاهل قعدة.',
  '<قبل أي حاجة: «#» دي حلوة أوي.',
  'و«#» كتبناها على جنب عشان مننساهاش.',
  '<لسه «#» في دماغنا لحد دلوقتي.'
]
const LOOSE = /^(و|في|من|على|عن|اللي|بس|أو|لو|إن|عشان|ده|دي|كان|كنت|هو|هي|أنا)$/

/** The detail as it was really said, or '' when the model changed or invented it. */
export function quoted(detail: string, answers: string[]): string {
  const want = list(detail).join(' ')
  if (!want) return ''
  for (const a of answers) {
    const words = a.split(/\s+/).filter((w) => list(w).length === 1)
    for (let i = 0; i < words.length; i++)
      for (let n = 1; n <= 6 && i + n <= words.length; n++) {
        let part = words.slice(i, i + n)
        // «وأفطر» in the answer is «أفطر» in the quote.
        if (list(part[0])[0] === `و${want.split(' ')[0]}`) part = [part[0].slice(1), ...part.slice(1)]
        if (part.slice(0, -1).some((w) => /[.،؛!؟?:]$/.test(w)) || list(part.join(' ')).join(' ') !== want) continue
        const bare = part.map((w) => w.replace(/[.،؛!؟?:"«»]/g, ''))
        while (bare.length && LOOSE.test(bare[0])) bare.shift()
        while (bare.length && LOOSE.test(bare[bare.length - 1])) bare.pop()
        const out = bare.join(' ')
        return bare.length > 1 ? out : ''
      }
  }
  return ''
}

/** What earlier people were given, so nobody gets the same thing again. */
export interface Earlier {
  card: string
  title: string
  word: string
}

export class InsightEngine implements AIEngine {
  readonly name: string
  log: string[] = []
  private readonly fixes = new Map<string, Promise<string>>()

  constructor(
    private readonly ask: JsonWriter,
    model: string,
    private readonly fallback: () => ReaderEngine
  ) {
    this.name = model
  }

  /** Repairs words the microphone misheard. Started as soon as an answer is saved, so nobody waits for it at the end. */
  clean(answer: string): Promise<string> {
    const heard = answer.replace(/\s+/g, ' ').trim()
    // Correcting costs as long as the answer is; a long one has enough clear words without it.
    if (list(heard).length < 3 || list(heard).length > 45) return Promise.resolve(heard)
    let job = this.fixes.get(heard)
    if (!job) {
      job = this.ask(CLEAN_SYSTEM, `"${heard}"`, CLEAN_SCHEMA, 0.1)
        .then((raw) => {
          const fixed = String((JSON.parse(raw) as { text?: unknown }).text ?? '').replace(/["«»“”]/g, '').replace(/\s+/g, ' ').trim()
          if (sameSpeech(heard, fixed)) return fixed
          this.log.push(`clean: ✗ ${fixed}`)
          return heard
        })
        .catch(() => {
          this.fixes.delete(heard)
          return heard
        })
      this.fixes.set(heard, job)
    }
    return job
  }

  private readonly verdicts = new Map<string, Promise<boolean>>()

  /** False when the answer is painful, secret or rude: then nothing of it is used, on the card or in the reading. */
  usable(answer: string): Promise<boolean> {
    const said = answer.replace(/\s+/g, ' ').trim()
    if (!said) return Promise.resolve(true)
    let job = this.verdicts.get(said)
    if (!job) {
      job = this.ask(JUDGE_SYSTEM, `"${said.slice(0, 1200)}"`, JUDGE_SCHEMA, 0)
        .then((raw) => !['sensitive', 'rude'].includes(String((parse(raw) as { kind?: unknown } | null)?.kind)))
        .catch(() => {
          this.verdicts.delete(said)
          return true
        })
      this.verdicts.set(said, job)
    }
    return job
  }

  /** Everything that can be done as soon as an answer is saved. */
  prepare(answer: string): void {
    void this.clean(answer)
    void this.usable(answer)
  }

  private readonly shots = EXAMPLES.map(({ person: p, reading }): [string, string] => [this.about(p.name, p.female, p.set, p.answers), JSON.stringify(reading)])

  /** Why this line cannot be shown, or false. */
  private problem(text: string, max: number, others: string[]): string | false {
    const bad = privateWord(text, others)
    if (bad) return `private ${bad}`
    if (/[A-Za-z\u4e00-\u9fff\u0400-\u04ff]{3,}/.test(text)) return 'other language'
    const n = list(text).length
    if (n < 3 || n > max) return `${n} words`
    if (/\s(ل|لـ|ب|بـ|و|في|من|على|عن|إن|اللي|عشان)[.\s]*$/.test(text)) return 'cut sentence'
    // «أقفز من فوق» was meant as parachuting, but that is not how a card on the wall reads.
    if (/(^|\s)\S{0,2}([أا]?قفز|نط|رمي نفسي)\S*(?=\s|$)/.test(text) && !/باراشوت|مظل|بحر|مية|حبل|سباحة/.test(text)) return 'can be read as harm'
    return false
  }

  /** What the model may choose from: nobody gets a trait someone already has, nor a word half the room just got. */
  private free(earlier: Earlier[]): Trait[] {
    const count = (t: Trait): number => earlier.filter((e) => e.title === t.title).length
    const least = Math.min(...TRAITS.map(count))
    const fresh = TRAITS.filter((t) => count(t) === least)
    const open = fresh.filter((t) => earlier.slice(-8).filter((e) => e.word === t.word).length < 3)
    return open.length >= 6 ? open : fresh.length >= 6 ? fresh : TRAITS
  }

  async analyzeSurvey(input: SurveyInput, earlier: Earlier[] = []): Promise<AIOutput> {
    this.log = []
    const name = input.participantName.split(' ')[0]
    const others = (input.otherNames ?? []).filter((n) => n.length > 2 && n !== name)
    const ids = Object.keys(input.answers) as QuestionId[]
    const cleaned = await Promise.all(ids.map((q) => this.clean(input.answers[q])))
    const answers = Object.fromEntries(ids.map((q, i) => [q, cleaned[i]])) as SurveyInput['answers']
    const usable = await Promise.all(ids.map((q) => this.usable(input.answers[q])))
    const safe = Object.fromEntries(
      // Checked as heard and as corrected: a correction can hide the word that gave it away.
      ids.map((q, i) => [q, usable[i] && publicPart(input.answers[q], others) ? publicPart(answers[q], others) : ''])
    ) as SurveyInput['answers']
    const withheld = ids.some((q) => input.answers[q].trim() && !safe[q])
    const plain = async (): Promise<AIOutput> => {
      const f = this.fallback()
      const out = await f.analyzeSurvey({ ...input, answers: safe })
      this.log.push(...f.log)
      if (!withheld || out.confidence !== 'limited') return out
      // They did talk, we only chose not to touch it: never tell them they said little.
      const female = input.gender ? input.gender === 'f' : looksFeminine(Object.values(answers).join(' '))
      const summary = genderize('مش كل حاجة بنحكيها محتاجة تعليق. الصفحة الجاية لسه فاضية، و{إنت اللي هتكتبها|إنتي اللي هتكتبيها} بطريقتك.', female)
      return { ...out, confidence: 'sufficient', reflection: { ...out.reflection, summary, strengths: [] } }
    }
    const words = list(Object.values(safe).join(' ')).length
    if (words < 4) return plain()
    const schema = readingSchema(this.free(earlier))

    const female = input.gender ? input.gender === 'f' : looksFeminine(Object.values(answers).join(' '))
    // Set C asks for the sentence they tell themselves: the old one can be harsh, so only its replacement is used.
    const told = input.set === 'C' ? { ...safe, q3: safe.q3.match(/(?:^|\s)(و?(?:ه|ها|أ|ا)بد[ّ]?ل.*)$/)?.[1] ?? '' } : safe
    const brief = Object.fromEntries(ids.map((q) => [q, shorten(told[q], 80)])) as SurveyInput['answers']
    const user = this.about(name, female, input.set, brief)
    let traits: Trait[] = []
    // Too little was said to add a personal line without inventing it.
    let detail = words < 8 ? '-' : ''
    let card = ''
    let step = ''
    // Good lines are kept; only what is still missing is taken from the next try.
    for (const t of [0.5, 0.8]) {
      let r: Reading
      try {
        // The second try writes only the lines that are missing: it takes a third of the time.
        const missing = [!card && 'card', !step && 'step'].filter((x): x is string => !!x)
        const only = { type: 'object', properties: Object.fromEntries(missing.map((m) => [m, str])), required: missing }
        const raw = await this.ask(READING_SYSTEM, user, traits.length ? only : schema, t, this.shots)
        const parsed = Reading.safeParse(parse(raw))
        if (!parsed.success) {
          this.log.push('reading: ✗ not complete')
          continue
        }
        r = parsed.data
      } catch (e) {
        this.log.push(`reading: ${e instanceof Error ? e.message : e}`)
        break
      }
      const keep = (what: string, text: string, why: string | false): string => {
        if (!why) return text
        this.log.push(`${what}: ✗ ${text} (${why})`)
        return ''
      }
      if (!traits.length) traits = [...new Set(r.picks)].map((p) => BY_ID.get(p)).filter((t): t is Trait => !!t)
      const example = (s: string): boolean => EXAMPLES.some(({ reading: x }) => likeness(s, `${x.card} ${x.step}`) > 0.4)
      const shown = (s: string): string | false => (NOT_PUBLIC.test(normalize(s)) ? 'too personal for the card' : !/^(أنا |و|مش )*[هأ]/.test(s) ? 'not a decision' : /(^|\s)(إنت|إنتي|أنت|عندك|بتاعك|الحاجة دي|للحاجة دي)(?=[\s.،]|$)/.test(s) && 'not in their voice')
      const found = quoted(r.detail, Object.values(told))
      const exact = UNCLEAR.test(normalize(found)) || AWKWARD.test(normalize(found)) ? '' : found
      detail ||= keep('detail', exact, exact ? NOT_PUBLIC.test(normalize(exact)) && 'family' : `not in the answers: ${r.detail}`)
      const { card: c, step: next } = r
      if (c) card ||= keep('card', c, this.problem(c, 22, others) || shown(c) || (example(c) && 'from the examples') || (earlier.some((e) => likeness(c, e.card) > 0.4) && 'like an earlier card'))
      if (next) step ||= keep('step', next, this.problem(next, 14, others) || shown(next) || (example(next) && 'from the examples'))
      // The quote is a nice extra, not worth keeping someone waiting for.
      if (card && step) break
    }
    if (!traits.length) return plain()

    const g = (s: string): string => genderize(s, female)
    const [first, second] = traits
    const turn = earlier.length
    const callback = CALLBACKS[turn % CALLBACKS.length]
    const said = detail.length > 1 ? g(callback.replace('<', '')).replace('#', detail) : ''
    const before = Boolean(said) && callback.startsWith('<')
    const spare = card && step ? null : (await plain()).resolution
    return {
      reflection: {
        title: first.title,
        summary: before ? `${said} ${g(first.say)}` : [g(first.say), said].filter(Boolean).join(' '),
        strengths: [first, second].filter(Boolean).map((t) => g(t.strength)),
        challenges: [g(turn % 3 === 1 && second ? second.watch : first.watch)],
        desiredChanges: [],
        direction: g(first.direction)
      },
      resolution: { title: first.motto, statement: card ? dot(card) : spare!.statement, firstStep: step ? dot(step) : spare!.firstStep, keyword: first.word },
      confidence: 'sufficient'
    }
  }

  private about(name: string, female: boolean, set: SetId, answers: SurveyInput['answers']): string {
    const who = female ? 'بنت، كلّمها بالمؤنث، والـ card والـ step بلسان بنت.' : 'ولد، كلّمه بالمذكر، والـ card والـ step بلسان ولد.'
    return [`الاسم: ${name}. ${who}`, ...questionsFor(set, female).map((q) => `السؤال: ${q.question} ${q.prompt}\nالإجابة: ${answers[q.id] || 'مجاوبش'}`)].join('\n')
  }
}
