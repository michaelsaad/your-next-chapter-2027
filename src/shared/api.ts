import type { AIOutput, Reflection, Resolution } from './ai/schema'
import type { QuestionId, SetId } from './questions'

export type Gender = 'm' | 'f'
export type SessionStatus = 'draft' | 'active' | 'closed'
export type ReviewStatus = 'pending' | 'approved' | 'rejected'

export interface Participant {
  id: number
  name: string
  gender: Gender | null
  photoPath: string | null
  /** Small JPEG data URL for display/export (never a file path in the renderer). */
  photo: string | null
  /** Organiser-only notes. */
  notes: string
  /** The mix of questions this person got; null until they start. */
  questionSet: SetId | null
  /** Hidden by an organiser: not in the names list nor on the wall. Nothing is deleted. */
  hidden: boolean
  isDemo: boolean
  createdAt: string
}

/** Square crop on the original photo, in its own pixels. May reach past the edges of a cut-out. */
export interface PhotoFrame {
  x: number
  y: number
  side: number
}

/** The uncropped photo behind a participant's avatar, for the photo editor. */
export interface PhotoSource {
  image: string
  frame: PhotoFrame | null
}

export interface ImportPhotosResult {
  added: number
  skipped: number
  failed: number
}

export interface ParticipantRow extends Participant {
  answeredCount: number
  result: { id: number; status: ReviewStatus; keyword: string } | null
}

export interface SurveySession {
  id: number
  title: string
  year: number
  status: SessionStatus
  createdAt: string
}

export interface SurveyResponse {
  id: number
  participantId: number
  sessionId: number
  questionId: QuestionId
  audioPath: string | null
  transcript: string
  skipped: boolean
  createdAt: string
}

export interface AIResult {
  id: number
  participantId: number
  sessionId: number
  reflection: Reflection
  resolution: Resolution
  confidence: AIOutput['confidence']
  engine: string
  status: ReviewStatus
  isApproved: boolean
  createdAt: string
}

export interface ResultRow extends AIResult {
  participantName: string
  photo: string | null
  isDemo: boolean
  questionSet: SetId | null
}

/** Public-safe card: never includes the private reflection. */
export interface WallCard {
  id: number
  name: string
  photo: string | null
  resolution: Resolution
}

export interface Settings {
  /** 'mock' = only the person's own words; 'ollama' = a local model shortens them. */
  aiEngine: 'mock' | 'ollama'
  ollamaUrl: string
  ollamaModel: string
  micDeviceId: string
  /** Lets participants type instead of record (demo / testing). */
  allowTyping: boolean
  /** Opens the organisers' panel and the name/photo editor. Keeps curious hands out; it is not strong security. */
  staffPassword: string
}

export interface SaveAnswerInput {
  participantId: number
  sessionId: number
  questionId: QuestionId
  audio?: ArrayBuffer
  mimeType?: string
  transcript?: string
  skipped: boolean
}

export interface TranscribeResult {
  ok: boolean
  text: string
  /** unavailable = the speech tool is missing or stopped; silent = nothing was heard. */
  reason?: 'unavailable' | 'silent'
}

export interface SaveAnswerResult {
  response: SurveyResponse
}

export interface AppApi {
  sessions: {
    list(): Promise<SurveySession[]>
    active(): Promise<SurveySession>
    create(title: string, year: number): Promise<SurveySession>
    setStatus(id: number, status: SessionStatus): Promise<void>
  }
  participants: {
    list(sessionId: number): Promise<ParticipantRow[]>
    create(input: { name: string; gender: Gender | null; photo?: string | null; notes?: string }): Promise<Participant>
    update(id: number, patch: { name?: string; gender?: Gender | null; notes?: string; hidden?: boolean }): Promise<Participant>
    /** Pick a folder of photos (e.g. the "Wanted - <name>.png" cards) and add one participant per image. Null if cancelled. */
    importPhotos(): Promise<ImportPhotosResult | null>
    /** Pass `source` with a new photo; pass only `source.frame` changes by sending the same image. */
    setPhoto(id: number, photo: string | null, source?: PhotoSource | null): Promise<Participant>
    /** Offline. Returns a transparent PNG, or null if it could not be done. */
    removeBackground(image: string): Promise<string | null>
    photoSource(id: number): Promise<PhotoSource | null>
    remove(id: number): Promise<void>
  }
  survey: {
    /** Gives the person their mix of questions (the same one if they come back). */
    begin(participantId: number): Promise<SetId>
    /** Recording → text, offline. Takes 16 kHz mono WAV. */
    transcribe(wav: ArrayBuffer): Promise<TranscribeResult>
    /** Starts correcting an answer while the person is still reading it, so nobody waits for it later. */
    prepare(text: string): Promise<void>
    saveAnswer(input: SaveAnswerInput): Promise<SaveAnswerResult>
    answers(participantId: number, sessionId: number): Promise<SurveyResponse[]>
    audio(responseId: number): Promise<ArrayBuffer | null>
    deleteAudio(participantId: number, sessionId: number): Promise<number>
  }
  ai: {
    analyze(participantId: number, sessionId: number): Promise<AIResult>
  }
  results: {
    list(sessionId: number): Promise<ResultRow[]>
    forParticipant(participantId: number, sessionId: number): Promise<AIResult | null>
    setStatus(id: number, status: ReviewStatus): Promise<void>
  }
  wall: {
    cards(sessionId: number): Promise<WallCard[]>
    /** The person pressed "enter 2027": their card may now appear on the wall. */
    admit(resultId: number): Promise<void>
    /** Opens the big screen, or brings it back into view. */
    open(): Promise<void>
    /** Puts it away until someone opens it again or the app restarts. */
    close(): Promise<void>
    isOpen(): Promise<boolean>
  }
  files: {
    savePng(dataUrl: string, suggestedName: string): Promise<string | null>
    chooseFolder(): Promise<string | null>
    writePng(folder: string, fileName: string, dataUrl: string): Promise<string>
    reveal(path: string): Promise<void>
    /** Small windows are shown scaled down, and that spoils the text of saved cards: real size while saving. */
    fullSize(on: boolean): Promise<void>
  }
  settings: {
    /** Is the local model installed and answering? */
    modelStatus(): Promise<{ ok: boolean; hasModel: boolean }>
    speechStatus(): Promise<{ installed: boolean; ready: boolean }>
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
  }
  demo: {
    seed(sessionId: number): Promise<number>
    clear(): Promise<number>
  }
  onDataChanged(cb: () => void): () => void
}
