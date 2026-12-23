import type { Reflection, Resolution } from '@shared/ai/schema'
import type {
  AIResult,
  Gender,
  ReviewStatus,
  SessionStatus,
  Settings,
  SurveyResponse,
  SurveySession,
  PhotoFrame
} from '@shared/api'
import { BRAND } from '@shared/brand'
import { SET_IDS, type QuestionId, type SetId } from '@shared/questions'
import type { Db } from './database'

const now = (): string => new Date().toISOString()

export interface ParticipantRecord {
  id: number
  name: string
  gender: Gender | null
  photoPath: string | null
  /** Uncropped original, kept so the framing can be changed later. */
  photoSource: string | null
  photoFrame: PhotoFrame | null
  /** Short organiser-only notes (never public, never sent to the AI). */
  notes: string
  questionSet: SetId | null
  /** Hidden by an organiser: kept with all their data, but not in the names list nor on the wall. */
  hidden: boolean
  isDemo: boolean
  createdAt: string
}

interface ParticipantRaw {
  id: number
  name: string
  gender: string | null
  photo_path: string | null
  photo_source: string | null
  photo_frame: string | null
  notes: string | null
  question_set: string | null
  hidden: number
  is_demo: number
  created_at: string
}

const toParticipant = (r: ParticipantRaw): ParticipantRecord => ({
  id: r.id,
  name: r.name,
  gender: (r.gender as Gender) ?? null,
  photoPath: r.photo_path,
  photoSource: r.photo_source,
  photoFrame: r.photo_frame ? (JSON.parse(r.photo_frame) as PhotoFrame) : null,
  notes: r.notes ?? '',
  questionSet: (r.question_set as SetId) ?? null,
  hidden: r.hidden === 1,
  isDemo: r.is_demo === 1,
  createdAt: r.created_at
})

export class ParticipantRepository {
  constructor(private readonly db: Db) {}

  list(): ParticipantRecord[] {
    return this.db.all<ParticipantRaw>('SELECT * FROM participants ORDER BY created_at DESC, id DESC').map(toParticipant)
  }

  get(id: number): ParticipantRecord | undefined {
    const r = this.db.get<ParticipantRaw>('SELECT * FROM participants WHERE id = ?', [id])
    return r && toParticipant(r)
  }

  create(input: { name: string; gender: Gender | null; notes?: string; isDemo?: boolean }): ParticipantRecord {
    const id = this.db.run('INSERT INTO participants (name, gender, notes, is_demo, created_at) VALUES (?, ?, ?, ?, ?)', [
      input.name,
      input.gender,
      input.notes ?? '',
      input.isDemo ? 1 : 0,
      now()
    ])
    return this.get(id)!
  }

  update(id: number, patch: { name?: string; gender?: Gender | null; photoPath?: string | null; notes?: string; hidden?: boolean }): ParticipantRecord {
    const p = this.get(id)
    if (!p) throw new Error(`participant ${id} not found`)
    this.db.run('UPDATE participants SET name = ?, gender = ?, photo_path = ?, notes = ?, hidden = ? WHERE id = ?', [
      patch.name ?? p.name,
      patch.gender === undefined ? p.gender : patch.gender,
      patch.photoPath === undefined ? p.photoPath : patch.photoPath,
      patch.notes ?? p.notes,
      (patch.hidden ?? p.hidden) ? 1 : 0,
      id
    ])
    return this.get(id)!
  }

  setSource(id: number, source: string | null, frame: PhotoFrame | null): ParticipantRecord {
    this.db.run('UPDATE participants SET photo_source = ?, photo_frame = ? WHERE id = ?', [source, frame && JSON.stringify(frame), id])
    return this.get(id)!
  }

  /** Keeps the mix someone already has; new people take A, B, C in turns. */
  assignSet(id: number): SetId {
    const have = this.get(id)?.questionSet
    if (have) return have
    const n = this.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM participants WHERE question_set IS NOT NULL AND is_demo = 0')?.n ?? 0
    return this.setQuestionSet(id, SET_IDS[n % SET_IDS.length])
  }

  setQuestionSet(id: number, set: SetId): SetId {
    this.db.run('UPDATE participants SET question_set = ? WHERE id = ?', [set, id])
    return set
  }

  remove(id: number): void {
    this.db.run('DELETE FROM participants WHERE id = ?', [id])
  }

  demoIds(): number[] {
    return this.db.all<{ id: number }>('SELECT id FROM participants WHERE is_demo = 1').map((r) => r.id)
  }
}

interface SessionRaw {
  id: number
  title: string
  year: number
  status: SessionStatus
  created_at: string
}

const toSession = (r: SessionRaw): SurveySession => ({ id: r.id, title: r.title, year: r.year, status: r.status, createdAt: r.created_at })

export class SessionRepository {
  constructor(private readonly db: Db) {}

  list(): SurveySession[] {
    return this.db.all<SessionRaw>('SELECT * FROM survey_sessions ORDER BY id DESC').map(toSession)
  }

  get(id: number): SurveySession | undefined {
    const r = this.db.get<SessionRaw>('SELECT * FROM survey_sessions WHERE id = ?', [id])
    return r && toSession(r)
  }

  create(title: string, year: number, status: SessionStatus = 'draft'): SurveySession {
    const id = this.db.run('INSERT INTO survey_sessions (title, year, status, created_at) VALUES (?, ?, ?, ?)', [title, year, status, now()])
    return this.get(id)!
  }

  /** Only one session may be active at a time. */
  setStatus(id: number, status: SessionStatus): void {
    this.db.transaction(() => {
      if (status === 'active') this.db.run("UPDATE survey_sessions SET status = 'closed' WHERE status = 'active' AND id <> ?", [id])
      this.db.run('UPDATE survey_sessions SET status = ? WHERE id = ?', [status, id])
    })
  }

  /** The active session, else the newest one, else a fresh default session. */
  active(): SurveySession {
    const active = this.db.get<SessionRaw>("SELECT * FROM survey_sessions WHERE status = 'active' ORDER BY id DESC LIMIT 1")
    if (active) return toSession(active)
    const latest = this.list()[0]
    if (latest) return latest
    return this.create(BRAND.sessionTitle, 2027, 'active')
  }
}

interface ResponseRaw {
  id: number
  participant_id: number
  session_id: number
  question_id: QuestionId
  audio_path: string | null
  transcript: string
  skipped: number
  created_at: string
}

const toResponse = (r: ResponseRaw): SurveyResponse => ({
  id: r.id,
  participantId: r.participant_id,
  sessionId: r.session_id,
  questionId: r.question_id,
  audioPath: r.audio_path,
  transcript: r.transcript,
  skipped: r.skipped === 1,
  createdAt: r.created_at
})

export class ResponseRepository {
  constructor(private readonly db: Db) {}

  forParticipant(participantId: number, sessionId: number): SurveyResponse[] {
    return this.db
      .all<ResponseRaw>('SELECT * FROM survey_responses WHERE participant_id = ? AND session_id = ? ORDER BY question_id', [participantId, sessionId])
      .map(toResponse)
  }

  get(id: number): SurveyResponse | undefined {
    const r = this.db.get<ResponseRaw>('SELECT * FROM survey_responses WHERE id = ?', [id])
    return r && toResponse(r)
  }

  /** Insert or replace the answer to one question (re-recording overwrites). */
  upsert(input: Omit<SurveyResponse, 'id' | 'createdAt'>): SurveyResponse {
    this.db.run(
      `INSERT INTO survey_responses (participant_id, session_id, question_id, audio_path, transcript, skipped, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (participant_id, session_id, question_id)
       DO UPDATE SET audio_path = excluded.audio_path, transcript = excluded.transcript, skipped = excluded.skipped, created_at = excluded.created_at`,
      [input.participantId, input.sessionId, input.questionId, input.audioPath, input.transcript, input.skipped ? 1 : 0, now()]
    )
    return this.forParticipant(input.participantId, input.sessionId).find((r) => r.questionId === input.questionId)!
  }

  clearAudio(id: number): void {
    this.db.run('UPDATE survey_responses SET audio_path = NULL WHERE id = ?', [id])
  }

  answeredCounts(sessionId: number): Map<number, number> {
    const rows = this.db.all<{ participant_id: number; n: number }>(
      'SELECT participant_id, COUNT(*) AS n FROM survey_responses WHERE session_id = ? AND skipped = 0 GROUP BY participant_id',
      [sessionId]
    )
    return new Map(rows.map((r) => [r.participant_id, r.n]))
  }

  audioPathsFor(participantId: number): string[] {
    return this.db
      .all<{ audio_path: string }>('SELECT audio_path FROM survey_responses WHERE participant_id = ? AND audio_path IS NOT NULL', [participantId])
      .map((r) => r.audio_path)
  }
}

interface ResultRaw {
  id: number
  participant_id: number
  session_id: number
  reflection_json: string
  resolution_json: string
  confidence: 'sufficient' | 'limited'
  engine: string
  review_status: ReviewStatus
  is_approved: number
  created_at: string
}

const toResult = (r: ResultRaw): AIResult => ({
  id: r.id,
  participantId: r.participant_id,
  sessionId: r.session_id,
  reflection: JSON.parse(r.reflection_json) as Reflection,
  resolution: JSON.parse(r.resolution_json) as Resolution,
  confidence: r.confidence as AIResult['confidence'],
  engine: r.engine,
  status: r.review_status,
  isApproved: r.is_approved === 1,
  createdAt: r.created_at
})

/** Test runs from before the new questions ('mock') stay in the file but are not shown. */
const CURRENT = `engine NOT LIKE 'mock%'`

export class ResultRepository {
  constructor(private readonly db: Db) {}

  forSession(sessionId: number): AIResult[] {
    return this.db.all<ResultRaw>(`SELECT * FROM ai_results WHERE session_id = ? AND ${CURRENT} ORDER BY created_at DESC, id DESC`, [sessionId]).map(toResult)
  }

  forParticipant(participantId: number, sessionId: number): AIResult | null {
    const r = this.db.get<ResultRaw>(`SELECT * FROM ai_results WHERE participant_id = ? AND session_id = ? AND ${CURRENT}`, [participantId, sessionId])
    return r ? toResult(r) : null
  }

  get(id: number): AIResult | undefined {
    const r = this.db.get<ResultRaw>('SELECT * FROM ai_results WHERE id = ?', [id])
    return r && toResult(r)
  }

  /** Public cards, oldest first so the wall plays them in the order people finished. */
  visible(sessionId: number): AIResult[] {
    return this.db
      .all<ResultRaw>(`SELECT * FROM ai_results WHERE session_id = ? AND is_approved = 1 AND ${CURRENT} ORDER BY created_at, id`, [sessionId])
      .map(toResult)
  }

  /**
   * Saves (or replaces) a participant's result. Cards need no approval: they go up when their owner walks in
   * («pending» until then); organisers can hide one afterwards with setStatus('rejected').
   */
  save(input: {
    participantId: number
    sessionId: number
    reflection: Reflection
    resolution: Resolution
    confidence: AIResult['confidence']
    engine: string
    status?: ReviewStatus
  }): AIResult {
    const status = input.status ?? 'approved'
    this.db.run(
      `INSERT INTO ai_results (participant_id, session_id, reflection_json, resolution_json, confidence, engine, review_status, is_approved, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (participant_id, session_id) DO UPDATE SET
         reflection_json = excluded.reflection_json, resolution_json = excluded.resolution_json,
         confidence = excluded.confidence, engine = excluded.engine,
         review_status = excluded.review_status, is_approved = excluded.is_approved, created_at = excluded.created_at`,
      [
        input.participantId,
        input.sessionId,
        JSON.stringify(input.reflection),
        JSON.stringify(input.resolution),
        input.confidence,
        input.engine,
        status,
        status === 'approved' ? 1 : 0,
        now()
      ]
    )
    return this.forParticipant(input.participantId, input.sessionId)!
  }

  setStatus(id: number, status: ReviewStatus): void {
    this.db.run('UPDATE ai_results SET review_status = ?, is_approved = ? WHERE id = ?', [status, status === 'approved' ? 1 : 0, id])
  }
}

export const DEFAULT_SETTINGS: Settings = {
  aiEngine: 'ollama',
  ollamaUrl: 'http://127.0.0.1:11434',
  ollamaModel: 'gemma4-e4b',
  micDeviceId: '',
  allowTyping: true,
  staffPassword: BRAND.staffPassword
}

export class SettingsRepository {
  constructor(private readonly db: Db) {}

  get(): Settings {
    const rows = this.db.all<{ key: string; value: string }>('SELECT key, value FROM settings')
    const stored = Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)]))
    return { ...DEFAULT_SETTINGS, ...stored } as Settings
  }

  set(patch: Partial<Settings>): Settings {
    this.db.transaction(() => {
      for (const [k, v] of Object.entries(patch)) {
        if (!(k in DEFAULT_SETTINGS) || v === undefined) continue
        this.db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [k, JSON.stringify(v)])
      }
    })
    return this.get()
  }
}

export interface Repositories {
  participants: ParticipantRepository
  sessions: SessionRepository
  responses: ResponseRepository
  results: ResultRepository
  settings: SettingsRepository
}

export const createRepositories = (db: Db): Repositories => ({
  participants: new ParticipantRepository(db),
  sessions: new SessionRepository(db),
  responses: new ResponseRepository(db),
  results: new ResultRepository(db),
  settings: new SettingsRepository(db)
})
