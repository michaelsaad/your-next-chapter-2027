import { genderize } from './ai/arabic'

export type QuestionId = 'q1' | 'q2' | 'q3' | 'q4'
/** Three mixes of four questions; people take turns between them so the wall never repeats itself. */
export type SetId = 'A' | 'B' | 'C'

export interface SurveyQuestion {
  id: QuestionId
  number: number
  emoji: string
  /** `{m|f}` markers; use questionsFor() to get plain text. */
  question: string
  prompt: string
}

export const QUESTION_IDS: QuestionId[] = ['q1', 'q2', 'q3', 'q4']
export const SET_IDS: SetId[] = ['A', 'B', 'C']
/** Short label above the progress bar, the same for every mix. */
export const STAGES: Record<QuestionId, string> = { q1: 'نظرة لورا', q2: 'اكتشف نفسك', q3: 'اللي هيتغيّر', q4: 'الفصل الجاي' }

const q = (id: QuestionId, emoji: string, question: string, prompt: string): SurveyQuestion => ({ id, number: Number(id[1]), emoji, question, prompt })

// Agreed with the user on 2026-12-22. Neutral on purpose: a joker, an optimist and a private person can all answer.
export const QUESTION_SETS: Record<SetId, SurveyQuestion[]> = {
  A: [
    q('q1', '☕', 'لو 2026 كانت واحد {تعرفه|تعرفيه}، كان هيبقى عامل إزاي؟', 'ولو قعدتوا على قهوة النهارده، {هتقوله|هتقوليله} إيه؟'),
    q('q2', '📖', 'لو {نزلت|نزلتي} بكتالوج زي الغسالة، هيبقى مكتوب فيه إيه؟', '{بتشتغل أحسن إمتى، وبتعلّق إمتى|بتشتغلي أحسن إمتى، وبتعلّقي إمتى}؟'),
    q('q3', '🛋️', 'لو دماغك أوضة، شكلها عامل إزاي دلوقتي؟', 'وإيه أول حاجة {هتوضبها|هتوضبيها} فيها؟'),
    q('q4', '🌤️', 'احكيلنا يوم عادي في 2027، بس على مزاجك.', 'إيه اللي فيه ومش موجود في يومك دلوقتي؟')
  ],
  B: [
    q('q1', '🔎', 'إيه الحاجة الصغيرة اللي حصلت السنة دي ولسه {فاكرها|فاكراها}؟', '{تفتكر|تفتكري} ليه دي بالذات اللي فضلت معاك؟'),
    q('q2', '🔋', 'لو ليك بطارية، إيه بيشحنك وإيه بيفصلك؟', '{وإنت|وإنتي} دلوقتي على كام في المية؟'),
    q('q3', '📅', 'إيه أكتر حاجة {بتقول|بتقولي} عليها «بكرة»؟', 'ولو بكرة ده جه، هيحصل إيه؟'),
    q('q4', '✨', '2027 خلصت {وإنت مبسوط|وإنتي مبسوطة}، مع إن مفيش حاجة كبيرة حصلت. إيه اللي اتغيّر؟', 'وبدأ إزاي؟')
  ],
  C: [
    q('q1', '😮', 'إيه اللي حصل في 2026 ولو {كنت سمعته|كنتي سمعتيه} في يناير {مكنتش هتصدق|مكنتيش هتصدقي}؟', 'احكي حصل إزاي.'),
    q('q2', '⏳', 'إيه الحاجة اللي {بتعملها|بتعمليها} والوقت بيجري {وإنت مش حاسس|وإنتي مش حاسة}؟', 'احكي آخر مرة {نسيت|نسيتي} نفسك فيها.'),
    q('q3', '💬', 'إيه الجملة اللي {بتقولها|بتقوليها} لنفسك كتير؟', 'ولو {هتبدّلها|هتبدّليها} في 2027، تبقى إيه؟'),
    q('q4', '🎈', 'إيه الحاجة اللي {هتجربها|هتجربيها} لو محدش هيعلّق عليك؟', '{وهتبدأها|وهتبدأيها} منين؟')
  ]
}

export const questionsFor = (set: SetId, female: boolean): SurveyQuestion[] =>
  QUESTION_SETS[set].map((x) => ({ ...x, question: genderize(x.question, female), prompt: genderize(x.prompt, female) }))
