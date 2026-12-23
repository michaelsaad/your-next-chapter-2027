import { create } from 'zustand'
import type { AIResult } from '@shared/api'
import { QUESTION_IDS, type QuestionId, type SetId } from '@shared/questions'

export type Step = 'register' | 'intro' | 'question' | 'processing' | 'result'

export interface AnswerDraft {
  /** kept = saved earlier tonight by this person, before they left and came back. */
  mode: 'none' | 'recorded' | 'typed' | 'skipped' | 'kept'
  blob?: Blob
  blobUrl?: string
  seconds?: number
  /** Recording → text: running, or why it gave nothing. */
  speech?: 'working' | 'unavailable' | 'silent'
  /** Typed answer, or the recording's transcript as edited by the person. */
  text: string
  saved: boolean
}

const empty = (): AnswerDraft => ({ mode: 'none', text: '', saved: false })

interface SurveyState {
  /** The mix of questions this person got. */
  set: SetId
  step: Step
  index: number
  answers: Record<QuestionId, AnswerDraft>
  result: AIResult | null
  setStep(step: Step): void
  setQuestions(set: SetId): void
  setIndex(i: number): void
  patch(id: QuestionId, p: Partial<AnswerDraft>): void
  setResult(r: AIResult | null): void
  /** Back to the first question still without an answer. The old words are not shown: anyone can tap a name. */
  resume(done: QuestionId[]): void
  reset(): void
}

const fresh = (): Record<QuestionId, AnswerDraft> =>
  Object.fromEntries(QUESTION_IDS.map((q) => [q, empty()])) as Record<QuestionId, AnswerDraft>

export const useSurvey = create<SurveyState>((set) => ({
  set: 'A',
  step: 'register',
  index: 0,
  answers: fresh(),
  result: null,
  setQuestions: (questions) => set({ set: questions }),
  setStep: (step) => set({ step }),
  setIndex: (index) => set({ index }),
  patch: (id, p) =>
    set((s) => {
      const prev = s.answers[id]
      if (p.blobUrl !== undefined && prev.blobUrl && prev.blobUrl !== p.blobUrl) URL.revokeObjectURL(prev.blobUrl)
      return { answers: { ...s.answers, [id]: { ...prev, ...p } } }
    }),
  setResult: (result) => set({ result }),
  resume: (done) =>
    set(() => {
      const next = QUESTION_IDS.findIndex((q) => !done.includes(q))
      const answers = fresh()
      for (const q of done) answers[q] = { ...empty(), mode: 'kept', saved: true }
      return next < 0 ? { answers, index: QUESTION_IDS.length - 1, step: 'processing' } : { answers, index: next, step: 'question' }
    }),
  reset: () =>
    set((s) => {
      Object.values(s.answers).forEach((a) => a.blobUrl && URL.revokeObjectURL(a.blobUrl))
      return { step: 'register', index: 0, answers: fresh(), result: null }
    })
}))
