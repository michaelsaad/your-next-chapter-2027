import { cpSync, mkdtempSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Db } from '../src/main/db/database'
import { createRepositories } from '../src/main/db/repositories'
import { AppService } from '../src/main/services/appService'

let dir: string
let svc: AppService
let db: Db

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'nc-test-'))
  db = await Db.open(join(dir, 'test.sqlite'))
  svc = new AppService(createRepositories(db), { audioDir: join(dir, 'audio'), photoDir: join(dir, 'photos') })
  svc.setSettings({ aiEngine: 'mock' })
})

afterAll(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('database + app service', () => {
  it('creates a default active session on first run', () => {
    const s = svc.activeSession()
    expect(s.status).toBe('active')
    expect(s.year).toBe(2027)
  })

  it('finds the photos again after the data folder was moved', async () => {
    const p = await svc.createParticipant({ name: 'صورة منقولة', gender: 'm', photo: 'data:image/png;base64,iVBORw0KGgo=' })
    db.flush()
    const moved = mkdtempSync(join(tmpdir(), 'nc-moved-'))
    cpSync(dir, moved, { recursive: true })
    const copy = await Db.open(join(moved, 'test.sqlite'))
    const repo = createRepositories(copy)
    new AppService(repo, { audioDir: join(moved, 'audio'), photoDir: join(moved, 'photos') })
    expect(repo.participants.get(p.id)?.photoPath?.startsWith(join(moved, 'photos'))).toBe(true)
    copy.close()
    rmSync(moved, { recursive: true, force: true })
  })

  it('stores answers (re-recording replaces) and audio files', async () => {
    const session = svc.activeSession()
    const p = await svc.createParticipant({ name: 'فادي', gender: 'm' })
    const audio = new Uint8Array([1, 2, 3, 4]).buffer
    const first = await svc.saveAnswer({ participantId: p.id, sessionId: session.id, questionId: 'q1', audio, mimeType: 'audio/webm', skipped: false })
    expect(first.response.audioPath && existsSync(first.response.audioPath)).toBe(true)
    await svc.saveAnswer({ participantId: p.id, sessionId: session.id, questionId: 'q1', transcript: 'عايز أكمل اللي ببدأه', skipped: false })
    const answers = svc.answers(p.id, session.id)
    expect(answers).toHaveLength(1)
    expect(answers[0].transcript).toBe('عايز أكمل اللي ببدأه')
    expect(existsSync(first.response.audioPath!)).toBe(false)
  })

  it('publishes a generated card straight to the wall, without the private reflection', async () => {
    const session = svc.activeSession()
    const p = await svc.createParticipant({ name: 'رامز', gender: 'm' })
    await svc.saveAnswer({ participantId: p.id, sessionId: session.id, questionId: 'q3', transcript: 'هغير الخوف، خايف أجرب حاجات جديدة', skipped: false })
    await svc.saveAnswer({ participantId: p.id, sessionId: session.id, questionId: 'q4', transcript: 'إني أكون جربت حاجات جديدة وثقتي زادت', skipped: false })
    const result = await svc.analyze(p.id, session.id)
    expect(result.status).toBe('approved')
    const cards = await svc.wallCards(session.id)
    const card = cards.find((c) => c.id === result.id)!
    expect(card.resolution.statement).toContain('حاجات جديدة')
    expect(JSON.stringify(card)).not.toContain('خايف')
    expect(Object.keys(card)).not.toContain('reflection')

    svc.setResultStatus(result.id, 'rejected')
    expect((await svc.wallCards(session.id)).some((c) => c.id === result.id)).toBe(false)
  })

  it('keeps a new card off the wall until the person walks in', async () => {
    const session = svc.activeSession()
    const p = await svc.createParticipant({ name: 'واقف على الباب', gender: 'm' })
    const r = await svc.analyze(p.id, session.id, true)
    const shown = async (): Promise<boolean> => (await svc.wallCards(session.id)).some((c) => c.id === r.id)
    expect(await shown()).toBe(false)
    svc.admit(r.id)
    expect(await shown()).toBe(true)
  })

  it('keeps a hidden card hidden when it is written again or its owner walks in', async () => {
    const session = svc.activeSession()
    const p = await svc.createParticipant({ name: 'كارت مخفي', gender: 'm' })
    const r = await svc.analyze(p.id, session.id, true)
    expect(r.status).toBe('pending')
    svc.setResultStatus(r.id, 'rejected')
    expect((await svc.analyze(p.id, session.id, true)).status).toBe('rejected')
    svc.admit(r.id)
    expect((await svc.wallCards(session.id)).some((c) => c.name === 'كارت مخفي')).toBe(false)
    svc.setResultStatus(r.id, 'approved')
    expect((await svc.analyze(p.id, session.id, true)).status).toBe('approved')
  })

  it('gives people the three mixes in turns and keeps a mix once given', async () => {
    const ids = []
    for (const name of ['واحد', 'اتنين', 'تلاتة']) ids.push((await svc.createParticipant({ name, gender: 'm' })).id)
    const sets = ids.map((id) => svc.begin(id))
    expect(new Set(sets).size).toBe(3)
    expect(ids.map((id) => svc.begin(id))).toEqual(sets)
  })

  it('seeds and clears clearly-labelled demo data', async () => {
    const session = svc.activeSession()
    expect(await svc.seedDemo(session.id)).toBe(5)
    const rows = await svc.participants(session.id)
    const demo = rows.filter((r) => r.isDemo)
    expect(demo).toHaveLength(5)
    expect(demo.every((r) => r.name.includes('تجريبي') && r.result)).toBe(true)
    expect(await svc.clearDemo()).toBe(5)
    expect((await svc.participants(session.id)).some((r) => r.isDemo)).toBe(false)
  })

  it('keeps organiser-only notes on a participant and keeps them off the wall', async () => {
    const session = svc.activeSession()
    const p = await svc.createParticipant({ name: 'جيهان سمير', gender: 'f', notes: 'جت متأخر' })
    expect(p.notes).toBe('جت متأخر')
    const u = await svc.updateParticipant(p.id, { notes: 'خلاص' })
    expect(u.notes).toBe('خلاص')
    expect(await svc.participantNames()).toContain('جيهان سمير')
    expect(JSON.stringify(await svc.wallCards(session.id))).not.toContain('خلاص')
  })

  it('hides a person from the wall and brings them back with everything kept', async () => {
    const session = svc.activeSession()
    const p = await svc.createParticipant({ name: 'مخفي', gender: 'm', notes: 'ملاحظة' })
    await svc.saveAnswer({ participantId: p.id, sessionId: session.id, questionId: 'q1', transcript: 'بحب أمشي بدري على البحر', skipped: false })
    await svc.analyze(p.id, session.id)
    const onWall = async (): Promise<boolean> => (await svc.wallCards(session.id)).some((c) => c.name === 'مخفي')
    expect(await onWall()).toBe(true)
    expect((await svc.updateParticipant(p.id, { hidden: true })).hidden).toBe(true)
    expect(await onWall()).toBe(false)
    await svc.updateParticipant(p.id, { gender: 'm' })
    const row = (await svc.participants(session.id)).find((r) => r.id === p.id)!
    expect(row).toMatchObject({ hidden: true, notes: 'ملاحظة', answeredCount: 1 })
    await svc.updateParticipant(p.id, { hidden: false })
    expect(await onWall()).toBe(true)
    await svc.removeParticipant(p.id)
  })

  it('persists to disk and reopens with the same data', async () => {
    db.flush()
    const reopened = await Db.open(join(dir, 'test.sqlite'))
    const names = createRepositories(reopened).participants.list().map((p) => p.name)
    expect(names).toEqual(expect.arrayContaining(['فادي', 'رامز']))
    reopened.close()
  })
})
