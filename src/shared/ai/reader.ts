import type { QuestionId, SetId } from '../questions'
import { genderize, looksFeminine, normalize, pick, seedOf } from './arabic'
import { PERSONALITIES, type Personality } from './personalities'
import { privateWord, publicPart } from './publicSafe'
import type { AIOutput } from './schema'
import type { AIEngine, SurveyInput } from './types'

/**
 * Personality reading. The small local model does the two things it is good at: shortening what the person said
 * and choosing which personality fits. It is never trusted with free text: every shortened line is checked word by
 * word against the answer, and the reading itself comes from personalities.ts around the person's own words.
 */
export type Writer = (prompt: string, temperature: number) => Promise<string>

type Box = 'year' | 'manual' | 'tidy' | 'visit' | 'step'
const NONE = 'لا يوجد'

const shots = (task: string, pairs: [string, string][]): string => `${task}\n${pairs.map(([a, b]) => `الكلام: ${a}\nالرد: ${b}`).join('\n')}\nالكلام: `

const COPY = 'استخدم كلام الشخص هو بس، ومتزودش أي كلمة من عندك.'
const YEAR = shots(`اختصر الكلام في سطر واحد قصير من 4 لـ 10 كلمات. ${COPY}`, [
  ['بص هو واحد بيقول أنا في السكة وهو لسه نايم، هقوله المرة الجاية اصحى الأول', 'واحد بيقول أنا في السكة وهو لسه نايم'],
  ['مرة ركبت القطر الغلط ونزلت طنطا وأكلت حلاوة ورجعت تاني يوم', 'ركبت القطر الغلط ونزلت طنطا وأكلت حلاوة'],
  ['يعني لقيت قطة صغيرة تحت العربية وخدتها البيت ومن ساعتها وهي نايمة على اللابتوب', 'لقيت قطة صغيرة تحت العربية وخدتها البيت']
])
const MANUAL = shots(`طلّع من الكلام الحاجة اللي بتخلي الشخص شغال كويس، من كلمتين لـ 7 كلمات. ${COPY}`, [
  ['ممنوع اللمس قبل الفطار، وبشتغل أحسن بالليل، وبعلّق لو حد استعجلني', 'الفطار الأول، والشغل بالليل'],
  ['بيشحنني الكورة مع صحابي وبيفصلني الزحمة، أنا على 60', 'الكورة مع صحابي'],
  ['لما برسم بنسى نفسي، آخر مرة قعدت لحد الفجر', 'الرسم لحد الفجر']
])
const TIDY: Record<SetId, string> = {
  A: shots(`طلّع من الكلام الحاجة الواحدة اللي الشخص عايز يوضبها أو يغيرها، من كلمة لـ 5 كلمات. لو مقالش اكتب: ${NONE}`, [
    ['أوضة مليانة كراتين مقفولة، أول حاجة هوضبها الموبايل، هقلل منه', 'الموبايل'],
    ['سوق الجمعة، كله فوق بعضه', NONE],
    ['مكركبة شوية، هبدأ بمواعيد النوم بتاعتي', 'مواعيد النوم']
  ]),
  B: shots(`طلّع من الكلام الحاجة اللي الشخص بيأجلها، من كلمة لـ 5 كلمات. لو مقالش اكتب: ${NONE}`, [
    ['الجيم طبعًا، كل يوم بقول بكرة', 'الجيم'],
    ['بقول بكرة هرتب الدولاب، ولو جه هلاقي هدوم من ثانوي', 'ترتيب الدولاب'],
    ['مش عارف والله، مفيش', NONE]
  ]),
  C: shots(`الشخص بيقول جملة لنفسه، وعايز يبدلها بجملة جديدة. اكتب الجملة الجديدة بس. لو مقالش جملة جديدة اكتب: ${NONE}`, [
    ['بقول لنفسي مش هلحق، ولو هبدلها هتبقى لسه بدري', 'لسه بدري'],
    ['بقول أنا كسول أوي، وفي 2027 عايز أقول خطوة خطوة', 'خطوة خطوة'],
    ['دايمًا بقول يلا بقى خلصنا', NONE]
  ])
}
const VISIT = shots(`طلّع من الكلام اللي الشخص نفسه يعمله أو يعيشه في 2027، من 3 لـ 9 كلمات. ${COPY}`, [
  ['أصحى على مهلي وأفطر مع أهلي وأروح الشغل ماشي، دلوقتي بجري طول اليوم', 'فطار مع أهلي وشغل على مهلي'],
  ['هجرب أغني قدام الناس، وهبدأ بأغنية واحدة', 'أغني قدام الناس'],
  ['بقيت بنام بدري وبقرا كل يوم صفحتين، بدأ إني سبت الموبايل بره الأوضة', 'أنام بدري وأقرا كل يوم صفحتين']
])
const TYPES: Personality[] = ['social', 'calm', 'finisher', 'planner', 'maker', 'explorer']
const TYPE = `الشخص ده أقرب لإيه؟ اختار رقم واحد بس: 1 اجتماعي بيحب اللمة، 2 هادي بيحب الروقان، 3 مجتهد بيكمل للآخر، 4 منظم بيحب الخطة، 5 فنان بيعمل بإيده، 6 مغامر بيجرب.
الكلام: اتقفل عليا السطوح وقعدت أغني لحد ما الجيران فتحولي. بشتغل أحسن لما حد يتحداني. هوضب دولابي. عايز أتعلم جيتار.
الرقم: 6
الكلام: لسه فاكرة إن جدتي علمتني الكحك. بيشحنني البيت وهو هادي، وبيفصلني الاستعجال. بأجل القراية. بقيت بقرا قبل النوم.
الرقم: 2
الكلام: نقلت بيت جديد في يوم واحد. بشتغل أحسن وأنا عامل قايمة. بقول لنفسي لسه بدري. هجرب أطبخ لصحابي كلهم.
الرقم: 4
الكلام: `

// ---------- checking the model against the person's words ----------
const GLUE = new Set('في من علي عن مع الي لحد بعد قبل كل كان كانت بقي غير لاول اول مره كمان بس ان انه انها اللي هو هي ده دي يا لما وهو وهي الاول و او ثم حاجه'.split(' '))
/** The word with every usual Egyptian prefix/suffix taken off, one at a time. */
function forms(w: string): Set<string> {
  const out = new Set([w])
  const grow = (re: RegExp): void => {
    for (const x of [...out]) {
      const y = x.replace(re, '')
      if (y.length >= 3) out.add(y)
    }
  }
  grow(/^[وف]/)
  grow(/^(ال|لل|بال|ب|ل)/)
  grow(/^(ه|ح|ب)/)
  grow(/^[ايتن]/)
  grow(/(ها|هم|ني|نا|كم|ه|ي|ك)$/)
  grow(/(وا|ين|ات|ت|ه|ي|و|ا)$/)
  return out
}
/** Words of `text` that the person never said. */
export function addedWords(text: string, answer: string): string[] {
  const said = new Set(normalize(answer).split(' ').flatMap((w) => [...forms(w)]))
  return normalize(text)
    .split(' ')
    .filter((w) => w && !GLUE.has(w) && !GLUE.has(w.replace(/^و/, '')) && ![...forms(w)].some((f) => said.has(f)))
}
const NEGATION = /(^|\s)(مش|مفيش|عمري|ولا|من غير|بلاش)(\s|$)|(^|\s)م\S{2,}ش(\s|$)/
const tidyText = (s: string): string =>
  s.split('\n')[0].replace(/^(الرد|الكلام|النبرة)\s*:/, '').replace(/["«»“”*]/g, '').replace(/\s+/g, ' ').replace(/[.،:\s]+$/, '').trim()
const words = (s: string): number => s.split(' ').filter(Boolean).length

// ---------- the person's own words, without a model ----------
const FILLER = /^((يعني|بصراحة|والله|طب|طيب|اه|آه|لا|بص|بصي|هو|مش عارف|مش عارفة|ممكن|يمكن|ا+م+|هه+)[\s،,.]+)+/
const VAGUE = /^(مش عارفة?|مفيش( حاجة)?( معينة)?|عادي|ولا حاجة|معرفش|شوية حاجات|لا يوجد|لا)[\s.]*$/

/** A short piece of the answer, cut at a natural stop. */
export function ownWords(answer: string, max = 9): string {
  const clean = answer.replace(/\s+/g, ' ').trim().replace(FILLER, '')
  const parts = clean.split(/[.!?؟،,;]+/).map((p) => p.trim()).filter(Boolean)
  let out = parts[0] ?? ''
  if (words(out) < 3 && parts[1]) out = `${out}، ${parts[1]}`
  const w = out.split(' ')
  if (w.length <= max) return out
  const stop = w.findIndex((x, i) => i >= 3 && i <= max && /^(عشان|علشان|لحد|بس|لما|وبعدين|وبعدها|لأن)$/.test(x))
  const cut = w.slice(0, stop > 0 ? stop : max)
  while (cut.length > 3 && /^(في|من|على|عن|مع|و|كل|أول|اللي|إن|ما|يا|أو)$/.test(cut[cut.length - 1])) cut.pop()
  return cut.join(' ') + (stop > 0 ? '' : '…')
}

/** Words that only made sense with what came after them. */
const TAIL = /^(الأول|الاول|طبعا|طبعًا|بقى|يعني|و|و?اللي|و?كده|و?ده|و?دي|وأنا|وانا|بس|لما|عشان)$/
const cutAt = (t: string, max: number): string => {
  const w = t.trim().replace(/\s(عشان|علشان|لأن|لأنه)\s.*$/, '').split(' ')
  while (w.length > 1 && TAIL.test(w[w.length - 1])) w.pop()
  return w.length <= max ? w.join(' ') : ''
}
const STARTS = /(?:^|[\s،,.])و?(?:هبدأها|هبدأ|هابدأ|هبتدي|بدأتها|بدأت|بدأ|ابتديت|ابتدى)\s+([^.!؟،,]+)/

/** "وهبدأ بـ…", when the person said how it starts. */
export function firstMove(answer: string): string {
  const m = answer.replace(/\s+/g, ' ').match(STARTS)
  if (!m) return ''
  const said = m[1].trim()
  const doing = said.replace(/^(ب?إني|ب?اني|لما)\s+/, '')
  // After "بدأ إني" comes the action itself ("برسم"); otherwise it reads "هبدأ بربع ساعة".
  const t = doing !== said ? doing : `هبدأ ${said.replace(/^بـ\s+/, 'بـ')}`
  const step = cutAt(t, 10)
  // "بدأ إني نسيت الجاكيت" says how it once happened, not something to do.
  return /^\S{2,}ت$/.test(step.split(' ')[0]) && doing !== said ? '' : step
}

/** Answers often follow the question's own wording, and then no model is needed. */
function said(box: 'manual' | 'tidy', set: SetId, answer: string): string {
  const PATTERNS: Record<string, RegExp[]> = {
    manualA: [/(?:^|\s)(لازم\s[^.،,]+?)(?=[.،,]|\sوبعد|\sو?مي|$)/, /((?:ممنوع|مينفعش|ماينفعش)\s[^.،,]+)/, /(بشتغل (?:أحسن|احسن|كويس|صح)\s.+?)(?=[.،,]|\sو?بعل[ّ]?ق|$)/],
    manualB: [/(?:بيشحنني|بيشحني|يشحنني|بتشحنني)\s+(.+?)(?=[.،,]|\sو?بيفصل|$)/],
    manualC: [],
    tidyA: [/(?:هوضبها|هوضبه|هوضب|أوضبها|أوضب|اوضب|هرتبها|هرتب|هشيل)\s+(?:هي\s|هو\s)?([^.،,]+)/],
    tidyB: [/[بأا]قول\s+(?:عليها\s+)?بكرة\s+(?:هبدأ\s+)?([^.،,]+?)(?=\sولو|\sبس|[.،,]|$)/],
    tidyC: [/(?:هبد[ّ]?لها|هابدلها|هبد[ّ]?ل|أبدلها|ابدلها)\s+(?:بـ\s*|ب(?=ال)|هتبقى\s|تبقى\s|وأقول\s|وأقولها\s|ب(?!كرة|كره)(?=\S{3}))?([^.،,]+)/]
  }
  for (const re of PATTERNS[box + set]) {
    const m = answer.match(re)
    if (m) return cutAt(m[1], box === 'manual' ? 9 : 6)
  }
  return ''
}

const trimTail = (t: string): string => {
  const w = t.replace(/[،,\s]+$/, '').split(' ')
  while (w.length > 2 && TAIL.test(w[w.length - 1])) w.pop()
  return w.join(' ')
}

/** How the reading introduces each quote, per mix of questions. */
const SAID: Record<SetId, { year: string; works: string }> = {
  A: { year: 'لو 2026 كانت واحد {تعرفه|تعرفيه}، {فإنت شايفه|فإنتي شايفاه} كده: ', works: 'والكتالوج بتاعك بيقول: ' },
  B: { year: 'من كل السنة، دي اللي فضلت معاك: ', works: 'واللي بيشحنك: ' },
  C: { year: 'الحاجة اللي {مكنتش هتصدقها|مكنتيش هتصدقيها} في يناير: ', works: 'واللي بينسّيك الوقت: ' }
}

// ---------- the reading ----------
export class ReaderEngine implements AIEngine {
  readonly name: string
  /** Lines the model got wrong (✗) or failed to answer; for the log and tests. */
  log: string[] = []
  personality: Personality = 'open'

  constructor(
    private readonly writer?: Writer,
    model = ''
  ) {
    this.name = writer ? model : 'قوالب'
  }

  private async write(box: string, prompt: string, bad: (s: string) => string | false): Promise<string> {
    if (!this.writer) return ''
    for (const t of [0.1, 0.5]) {
      let raw = ''
      try {
        raw = await this.writer(prompt, t)
      } catch (e) {
        this.log.push(`${box}: ${e instanceof Error ? e.message : e}`)
        return ''
      }
      const s = tidyText(raw)
      const why = s ? bad(s) : 'empty'
      if (!why) return s
      this.log.push(`${box}: ✗ ${s} (${why})`)
    }
    return ''
  }

  async analyzeSurvey(input: SurveyInput): Promise<AIOutput> {
    this.log = []
    const { set } = input
    const name = input.participantName.split(' ')[0]
    const others = (input.otherNames ?? []).filter((n) => n.length > 2 && n !== name)
    const all = Object.values(input.answers).join(' ')
    const female = input.gender ? input.gender === 'f' : looksFeminine(all)
    const g = (s: string): string => genderize(s, female)
    const seed = seedOf(all + name)
    const safe = Object.fromEntries(
      Object.entries(input.answers).map(([k, v]) => {
        const s = publicPart(v.replace(/\s+/g, ' ').trim(), others)
        return [k, VAGUE.test(s) ? '' : s]
      })
    ) as Record<QuestionId, string>

    const check = (source: string, max: number) => (s: string): string | false => {
      if (s.startsWith(NONE)) return false
      if (words(s) > max) return 'long'
      const extra = addedWords(s, source)
      if (extra.length) return `added ${extra.join(' ')}`
      if (NEGATION.test(s) !== NEGATION.test(source) && NEGATION.test(s)) return 'negation'
      if (privateWord(s, others)) return 'private'
      return false
    }
    /** null = the model says the person did not mention it. */
    const box = async (id: Box, prompt: string, source: string, max: number, also: (s: string) => string | false = () => false): Promise<string | null> => {
      if (!source) return null
      const s = await this.write(id, `${prompt}${source}\nالرد:`, (s) => check(source, max)(s) || (!s.startsWith(NONE) && also(s)))
      return s.startsWith(NONE) ? null : s
    }

    const found: Partial<Record<Box, string>> = {}
    const add = (id: Box, text: string | null | undefined): void => {
      const clean = trimTail(tidyText(text ?? ''))
      if (clean && !VAGUE.test(clean) && !privateWord(clean, others)) found[id] = clean
    }

    const sentence = safe.q1.split(/[.!?؟\n]/)[0].trim().replace(FILLER, '')
    const opening = normalize(sentence).split(' ').slice(0, 8)
    const year =
      words(sentence) >= 3 && words(sentence) <= 13
        ? sentence
        : await box('year', YEAR, safe.q1, 12, (s) => !opening.includes(normalize(s).split(' ')[0]) && 'starts elsewhere')
    add('year', year || (safe.q1 && ownWords(safe.q1, 10)))

    const manual = said('manual', set, safe.q2) || (set !== 'C' && words(safe.q2) > 6 ? await box('manual', MANUAL, safe.q2, 9, (s) => /[،,]|\sو/.test(s) && 'joined pieces') : '')
    add('manual', manual || (safe.q2 && ownWords(safe.q2, 8)))

    // Set C: the old sentence can be harsh self-talk, so without a clear new one nothing is printed.
    let tidy: string | null = said('tidy', set, safe.q3)
    const thing = safe.q3.replace(FILLER, '').split(/[.!?؟،,]/)[0].trim()
    if (set === 'B' && thing && words(thing) <= 5) tidy = thing.replace(/^إني\s/, '')
    if (!tidy && set !== 'B') tidy = words(safe.q3) > 3 ? await box('tidy', TIDY[set], safe.q3, 6) : ''
    else if (!tidy) tidy = await box('tidy', TIDY[set], safe.q3, 6)
    add('tidy', tidy)

    // The small first step sits in the last answer, or in the room that gets tidied ("هنام قبل 12").
    const promise = set === 'A' ? safe.q3.match(/[،,.]\s*(ه(?!وضب|يبقى|تبقى|لاقي|رتب|شيل|ي|ت)\S+\s[^.،,]+)/) : null
    const step = firstMove(safe.q4) || (promise ? cutAt(promise[1], 8) : '')
    const wish = safe.q4.replace(/\s+/g, ' ').replace(STARTS, '').trim() || safe.q4
    const whole = wish.split(/[.!?؟]/)[0].trim().replace(FILLER, '')
    const visit = words(whole) <= 13 ? whole : await box('visit', VISIT, wish, 13)
    add('visit', visit || (wish && ownWords(wish, 9)))
    add('step', step === visit ? '' : step)

    const usable = Object.values(safe).filter(Boolean).join(' . ')
    const type = words(usable) < 8 ? 'open' : await this.type(usable)
    this.personality = type
    const p = PERSONALITIES[type]
    const { year: past, manual: works, tidy: change, visit: wished, step: first } = found
    const say = SAID[set]
    const list = (...x: (string | false | undefined)[]): string[] => x.filter((v): v is string => !!v).map(g)

    // "السنة دي" + their own picture of 2027 + what they want to change + how this personality goes about it.
    const dream =
      wished &&
      { A: `السنة دي {عايز|عايزة} يومي يبقى كده: ${wished}`, B: `في آخر 2027 هقول: ${wished}`, C: /^ه/.test(wished) ? `السنة دي ${wished}` : `السنة دي هجرب: ${wished}` }[set]
    const fix = change && { A: `هوضب ${change}`, B: `مش هأجّل «${change}» لبكرة`, C: `الجملة اللي هقولها لنفسي: «${change}»` }[set]
    const ending = pick(p.promise, seed)
    const statement = dream || fix ? `${[dream, fix].filter(Boolean).join('. و')}${words(`${dream ?? ''} ${fix ?? ''}`) < 22 ? `، ${ending}` : ''}.` : `السنة دي هبدأ صفحة جديدة، ${ending}.`

    return {
      reflection: {
        title: pick(p.titles, seed),
        summary: list(past && `${say.year}«${past}».`, works && `${say.works}«${works}».`, pick(p.readings, seed, 1)).join(' '),
        strengths: list(p.strength),
        challenges: list(change && { A: `اللي عايز يتوضب: ${change}`, B: `اللي بيتأجل لبكرة: ${change}`, C: '' }[set]),
        desiredChanges: list(wished, change && set === 'C' && `الجملة الجديدة: «${change}»`, first),
        direction: g(pick(p.direction, seed, 2))
      },
      resolution: { title: pick(p.cardTitles, seed, 1), statement: g(statement), firstStep: g(first ? `${first}.` : pick(p.step, seed, 1)), keyword: p.keyword },
      confidence: type === 'open' ? 'limited' : 'sufficient'
    }
  }

  private async type(said: string): Promise<Personality> {
    const s = await this.write('type', `${TYPE}${said.slice(0, 900)}\nالرقم:`, (x) => !/^[1-6]/.test(x) && 'unknown')
    // The model leans towards "social", so what they actually mention counts as much as its guess.
    const score = (t: Personality): number =>
      (said.match(new RegExp(PERSONALITIES[t].hints, 'g'))?.length ?? 0) + (s && TYPES[Number(s[0]) - 1] === t ? (t === 'social' ? 0.8 : 1.5) : 0)
    return TYPES.reduce((best, t) => (score(t) > score(best) ? t : best), 'calm')
  }
}
