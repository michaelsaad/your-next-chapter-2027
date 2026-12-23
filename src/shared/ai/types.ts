import type { QuestionId, SetId } from '../questions'
import type { AIOutput } from './schema'

export interface SurveyInput {
  participantName: string
  gender?: 'm' | 'f'
  set: SetId
  /** Empty string when the question was skipped. */
  answers: Record<QuestionId, string>
  /** First names of the other members: a sentence naming one of them is never printed. */
  otherNames?: string[]
}

/** Survey answers in, private reflection + public resolution card out. */
export interface AIEngine {
  readonly name: string
  analyzeSurvey(input: SurveyInput): Promise<AIOutput>
}
