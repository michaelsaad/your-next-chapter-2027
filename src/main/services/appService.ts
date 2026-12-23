import { existsSync, mkdirSync } from 'node:fs'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join, normalize } from 'node:path'
import { type Earlier, InsightEngine } from '@shared/ai/insight'
import { ReaderEngine } from '@shared/ai/reader'
import type { SurveyInput } from '@shared/ai/types'
import type {
  AIResult,
  Gender,
  Participant,
  PhotoSource,
  ParticipantRow,
  ResultRow,
  ReviewStatus,
  SaveAnswerInput,
  SaveAnswerResult,
  SessionStatus,
  Settings,
  SurveySession,
  WallCard
} from '@shared/api'
import { DEMO_LABEL, DEMO_PROFILES, publicName } from '@shared/demoData'
import { QUESTION_IDS, type SetId } from '@shared/questions'
import type { ParticipantRecord, Repositories } from '../db/repositories'
import { ollamaJson, ollamaWriter, pingOllama, warmUp } from './ollama'

export interface Paths {
  audioDir: string
  photoDir: string
}

const extFor = (mime?: string): string => (mime?.includes('ogg') ? 'ogg' : mime?.includes('mp4') ? 'm4a' : 'webm')

/**
 * Application service: all use cases live here, independent of Electron IPC and React.
 * Engines are resolved from settings on each call, so switching engines needs no restart.
 */
export class AppService {
  private photoCache = new Map<string, string>()

  constructor(
    private readonly repo: Repositories,
    private readonly paths: Paths,
    private readonly notify: () => void = () => {}
  ) {
    for (const d of [paths.audioDir, paths.photoDir]) mkdirSync(d, { recursive: true })
    this.followMovedPhotos()
  }

  /** Photos are saved with their full path: when the data folder was moved or restored elsewhere, point to the files in it. */
  private followMovedPhotos(): void {
    const here = (path: string | null): string | null => {
      if (!path || dirname(normalize(path)) === normalize(this.paths.photoDir)) return path
      const moved = join(this.paths.photoDir, basename(path))
      return existsSync(moved) ? moved : path
    }
    for (const p of this.repo.participants.list()) {
      const [photoPath, source] = [here(p.photoPath), here(p.photoSource)]
      if (photoPath !== p.photoPath) this.repo.participants.update(p.id, { photoPath })
      if (source !== p.photoSource) this.repo.participants.setSource(p.id, source, p.photoFrame)
    }
  }

  // ---------- engine ----------
  private insight: { key: string; engine: InsightEngine } | null = null

  /** One engine is kept per model: it remembers the answers it already corrected. */
  private engine(): InsightEngine | ReaderEngine {
    const { aiEngine, ollamaUrl, ollamaModel } = this.repo.settings.get()
    if (aiEngine !== 'ollama') return new ReaderEngine()
    const key = `${ollamaUrl} ${ollamaModel}`
    if (this.insight?.key !== key)
      this.insight = { key, engine: new InsightEngine(ollamaJson(ollamaUrl, ollamaModel), ollamaModel, () => new ReaderEngine(ollamaWriter(ollamaUrl, ollamaModel), ollamaModel)) }
    return this.insight.engine
  }

  /** What the people before this one were given. */
  private earlier(sessionId: number, participantId: number): Earlier[] {
    return this.repo.results
      .forSession(sessionId)
      .filter((r) => r.participantId !== participantId)
      .sort((a, b) => a.id - b.id)
      .map((r) => ({ card: r.resolution.statement, title: r.reflection.title, word: r.resolution.keyword }))
  }

  /** Called when the app opens, so the first person does not wait for the model to load. */
  async warmModel(): Promise<void> {
    const { aiEngine, ollamaUrl, ollamaModel } = this.repo.settings.get()
    if (aiEngine === 'ollama') await warmUp(ollamaUrl, ollamaModel)
  }

  begin(participantId: number): SetId {
    return this.repo.participants.assignSet(participantId)
  }

  // ---------- sessions ----------
  sessions(): SurveySession[] {
    return this.repo.sessions.list()
  }
  activeSession(): SurveySession {
    return this.repo.sessions.active()
  }
  createSession(title: string, year: number): SurveySession {
    const s = this.repo.sessions.create(title, year)
    this.notify()
    return s
  }
  setSessionStatus(id: number, status: SessionStatus): void {
    this.repo.sessions.setStatus(id, status)
    this.notify()
  }

  // ---------- participants ----------
  private async readImage(file: string): Promise<string> {
    const mime = file.endsWith('.webp') ? 'webp' : file.endsWith('.png') ? 'png' : 'jpeg'
    return `data:image/${mime};base64,${(await readFile(file)).toString('base64')}`
  }

  private async photoOf(p: ParticipantRecord): Promise<string | null> {
    if (!p.photoPath || !existsSync(p.photoPath)) return null
    const cached = this.photoCache.get(p.photoPath)
    if (cached) return cached
    const data = await this.readImage(p.photoPath)
    this.photoCache.set(p.photoPath, data)
    return data
  }

  private async toParticipant(p: ParticipantRecord): Promise<Participant> {
    return { ...p, photo: await this.photoOf(p) }
  }

  async participants(sessionId: number): Promise<ParticipantRow[]> {
    const counts = this.repo.responses.answeredCounts(sessionId)
    const results = new Map(this.repo.results.forSession(sessionId).map((r) => [r.participantId, r]))
    return Promise.all(
      this.repo.participants.list().map(async (p) => {
        const r = results.get(p.id)
        return {
          ...(await this.toParticipant(p)),
          answeredCount: counts.get(p.id) ?? 0,
          result: r ? { id: r.id, status: r.status, keyword: r.resolution.keyword } : null
        }
      })
    )
  }

  /** Tell open windows to reload (after a batch of quiet changes). */
  dataChanged(): void {
    this.notify()
  }

  /** Names of real (non-demo) participants, for duplicate checks on import. */
  async participantNames(): Promise<string[]> {
    return this.repo.participants.list().filter((p) => !p.isDemo).map((p) => p.name)
  }

  async createParticipant(input: { name: string; gender: Gender | null; photo?: string | null; notes?: string; isDemo?: boolean; quiet?: boolean }): Promise<Participant> {
    const name = input.name.trim().slice(0, 60)
    if (!name) throw new Error('name required')
    let p = this.repo.participants.create({ name, gender: input.gender, notes: input.notes?.trim().slice(0, 300), isDemo: input.isDemo })
    if (input.photo) p = await this.storePhoto(p.id, input.photo)
    if (!input.quiet) this.notify()
    return this.toParticipant(p)
  }

  async updateParticipant(id: number, patch: { name?: string; gender?: Gender | null; notes?: string; hidden?: boolean }): Promise<Participant> {
    const p = this.repo.participants.update(id, {
      ...patch,
      name: patch.name?.trim().slice(0, 60) || undefined,
      notes: patch.notes?.trim().slice(0, 300)
    })
    this.notify()
    return this.toParticipant(p)
  }

  private async writeImage(name: string, dataUrl: string): Promise<string> {
    const m = dataUrl.match(/^data:image\/([a-z+]+);base64,(.+)$/)
    if (!m) throw new Error('invalid image')
    const file = join(this.paths.photoDir, `${name}-${Date.now()}.${m[1] === 'webp' || m[1] === 'png' ? m[1] : 'jpg'}`)
    await writeFile(file, Buffer.from(m[2], 'base64'))
    return file
  }

  private async dropImage(file: string | null | undefined): Promise<void> {
    if (!file) return
    this.photoCache.delete(file)
    await rm(file, { force: true })
  }

  /** New files are written before the old ones go, so a failed save never loses a photo. */
  private async storePhoto(id: number, dataUrl: string | null, source?: PhotoSource | null): Promise<ParticipantRecord> {
    const old = this.repo.participants.get(id)
    if (!old) throw new Error(`participant ${id} not found`)
    const photoPath = dataUrl ? await this.writeImage(`${id}`, dataUrl) : null
    const sourcePath = dataUrl && source ? await this.writeImage(`${id}-full`, source.image) : null
    this.repo.participants.setSource(id, sourcePath, sourcePath ? source!.frame : null)
    const p = this.repo.participants.update(id, { photoPath })
    await this.dropImage(old.photoPath)
    await this.dropImage(old.photoSource)
    return p
  }

  async setPhoto(id: number, dataUrl: string | null, source?: PhotoSource | null): Promise<Participant> {
    const p = await this.storePhoto(id, dataUrl, source)
    this.notify()
    return this.toParticipant(p)
  }

  /** The uncropped photo when we have it, otherwise the avatar itself. */
  async photoSource(id: number): Promise<PhotoSource | null> {
    const p = this.repo.participants.get(id)
    if (!p) return null
    if (p.photoSource && existsSync(p.photoSource)) return { image: await this.readImage(p.photoSource), frame: p.photoFrame }
    const image = await this.photoOf(p)
    return image ? { image, frame: null } : null
  }

  /** Attaches originals to people imported earlier, only while they still have that same imported photo. */
  async attachSource(name: string, imported: Buffer, source: PhotoSource): Promise<boolean> {
    const p = this.repo.participants.list().find((x) => x.name === name && !x.isDemo && !x.photoSource)
    if (!p?.photoPath || !existsSync(p.photoPath) || !(await readFile(p.photoPath)).equals(imported)) return false
    this.repo.participants.setSource(p.id, await this.writeImage(`${p.id}-full`, source.image), source.frame)
    return true
  }

  async removeParticipant(id: number): Promise<void> {
    const p = this.repo.participants.get(id)
    if (!p) return
    await Promise.all(this.repo.responses.audioPathsFor(id).map((f) => rm(f, { force: true })))
    await this.dropImage(p.photoPath)
    await this.dropImage(p.photoSource)
    this.repo.participants.remove(id)
    this.notify()
  }

  // ---------- survey ----------
  async saveAnswer(input: SaveAnswerInput): Promise<SaveAnswerResult> {
    const prev = this.repo.responses.forParticipant(input.participantId, input.sessionId).find((r) => r.questionId === input.questionId)
    if (prev?.audioPath) await rm(prev.audioPath, { force: true })

    let audioPath: string | null = null
    // The renderer shows the transcript for editing first, so this is what the person approved.
    const transcript = (input.transcript ?? '').trim()

    if (!input.skipped && input.audio && input.audio.byteLength > 0) {
      const dir = join(this.paths.audioDir, String(input.participantId))
      mkdirSync(dir, { recursive: true })
      audioPath = join(dir, `${input.sessionId}-${input.questionId}-${Date.now()}.${extFor(input.mimeType)}`)
      await writeFile(audioPath, Buffer.from(input.audio))
    }

    const response = this.repo.responses.upsert({
      participantId: input.participantId,
      sessionId: input.sessionId,
      questionId: input.questionId,
      audioPath,
      transcript: input.skipped ? '' : transcript,
      skipped: input.skipped
    })
    // Corrected in the background while the next question is being answered.
    const engine = this.engine()
    if (!input.skipped && engine instanceof InsightEngine) engine.prepare(transcript)
    return { response }
  }

  answers(participantId: number, sessionId: number) {
    return this.repo.responses.forParticipant(participantId, sessionId)
  }

  async audio(responseId: number): Promise<ArrayBuffer | null> {
    const r = this.repo.responses.get(responseId)
    if (!r?.audioPath || !existsSync(r.audioPath)) return null
    const buf = await readFile(r.audioPath)
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer
  }

  /** Deletes a participant's recordings (transcripts stay). Returns how many files were removed. */
  async deleteAudio(participantId: number, sessionId: number): Promise<number> {
    let n = 0
    for (const r of this.repo.responses.forParticipant(participantId, sessionId)) {
      if (!r.audioPath) continue
      await rm(r.audioPath, { force: true })
      this.repo.responses.clearAudio(r.id)
      n++
    }
    return n
  }

  // ---------- AI ----------
  /** The person walked in: their card goes up. One an organiser has hidden stays hidden. */
  admit(resultId: number): void {
    if (this.repo.results.get(resultId)?.status !== 'pending') return
    this.repo.results.setStatus(resultId, 'approved')
    this.notify()
  }

  /** The text is final unless the person edits it, so its checks can start while they read it. */
  prepare(text: string): void {
    const engine = this.engine()
    if (engine instanceof InsightEngine) engine.prepare(text)
  }

  /** `hold`: written for the person sitting here, so the card stays off the wall («pending») until they walk in. */
  async analyze(participantId: number, sessionId: number, hold = false): Promise<AIResult> {
    const people = this.repo.participants.list()
    const p = people.find((x) => x.id === participantId)
    if (!p) throw new Error('participant not found')
    const responses = this.repo.responses.forParticipant(participantId, sessionId)
    const answers = Object.fromEntries(
      QUESTION_IDS.map((q) => {
        const r = responses.find((x) => x.questionId === q)
        return [q, r && !r.skipped ? r.transcript : '']
      })
    ) as SurveyInput['answers']
    const first = (name: string): string => publicName(name).split(' ')[0]
    const engine = this.engine()
    const survey: SurveyInput = {
      participantName: publicName(p.name),
      gender: p.gender ?? undefined,
      set: this.begin(participantId),
      answers,
      otherNames: [...new Set(people.filter((x) => !x.isDemo && x.id !== p.id).map((x) => first(x.name)))]
    }
    const out = engine instanceof InsightEngine ? await engine.analyzeSurvey(survey, this.earlier(sessionId, participantId)) : await engine.analyzeSurvey(survey)
    const failed = engine.log.filter((l) => !l.includes('✗'))
    if (failed.length) console.warn('[ai] model not answering, own words used:', failed[0])
    // Written again: a card that was hidden stays hidden, and one that is up stays up.
    const status = this.repo.results.forParticipant(participantId, sessionId)?.status ?? (hold ? 'pending' : 'approved')
    const result = this.repo.results.save({ participantId, sessionId, ...out, status, engine: failed.length ? 'قوالب (الموديل مردش)' : engine.name })
    this.notify()
    return result
  }

  // ---------- results / wall ----------
  async results(sessionId: number): Promise<ResultRow[]> {
    const people = new Map(this.repo.participants.list().map((p) => [p.id, p]))
    const rows = this.repo.results.forSession(sessionId)
    return Promise.all(
      rows.map(async (r) => {
        const p = people.get(r.participantId)
        return { ...r, participantName: p?.name ?? '—', photo: p ? await this.photoOf(p) : null, isDemo: p?.isDemo ?? false, questionSet: p?.questionSet ?? null }
      })
    )
  }

  resultFor(participantId: number, sessionId: number): AIResult | null {
    return this.repo.results.forParticipant(participantId, sessionId)
  }

  setResultStatus(id: number, status: ReviewStatus): void {
    this.repo.results.setStatus(id, status)
    this.notify()
  }

  /** Public data only: name, photo and the resolution. Never the reflection. */
  async wallCards(sessionId: number): Promise<WallCard[]> {
    const people = new Map(this.repo.participants.list().map((p) => [p.id, p]))
    const cards: WallCard[] = []
    for (const r of this.repo.results.visible(sessionId)) {
      const p = people.get(r.participantId)
      if (!p || p.hidden) continue
      cards.push({ id: r.id, name: publicName(p.name), photo: await this.photoOf(p), resolution: r.resolution })
    }
    return cards
  }

  // ---------- settings ----------
  async modelStatus(): Promise<{ ok: boolean; hasModel: boolean }> {
    const s = this.repo.settings.get()
    const { ok, hasModel } = await pingOllama(s.ollamaUrl, s.ollamaModel)
    return { ok, hasModel }
  }

  settings(): Settings {
    return this.repo.settings.get()
  }
  setSettings(patch: Partial<Settings>): Settings {
    const s = this.repo.settings.set(patch)
    this.notify()
    return s
  }

  // ---------- demo data ----------
  async seedDemo(sessionId: number): Promise<number> {
    for (const d of DEMO_PROFILES) {
      const p = await this.createParticipant({ name: `${d.name} ${DEMO_LABEL}`, gender: d.gender, isDemo: true })
      this.repo.participants.setQuestionSet(p.id, d.set)
      for (const q of QUESTION_IDS) await this.saveAnswer({ participantId: p.id, sessionId, questionId: q, transcript: d.answers[q], skipped: false })
      await this.analyze(p.id, sessionId)
    }
    return DEMO_PROFILES.length
  }

  async clearDemo(): Promise<number> {
    const ids = this.repo.participants.demoIds()
    for (const id of ids) await this.removeParticipant(id)
    return ids.length
  }
}
