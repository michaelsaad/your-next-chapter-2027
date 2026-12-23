/**
 * In-memory stand-in for the Electron bridge, used only when the renderer runs in a plain
 * browser (npm run dev:web) for quick UI work. The real app always uses the preload API.
 */
import { BRAND } from '@shared/brand'
import { ReaderEngine } from '@shared/ai/reader'
import type { SurveyInput } from '@shared/ai/types'
import type {
  AIResult,
  AppApi,
  Participant,
  PhotoSource,
  ParticipantRow,
  ResultRow,
  SurveyResponse,
  SurveySession,
  Settings,
  WallCard
} from '@shared/api'
import { DEMO_LABEL, DEMO_PROFILES } from '@shared/demoData'
import { QUESTION_IDS, SET_IDS } from '@shared/questions'

export function createBrowserApi(): AppApi {
  const now = (): string => new Date().toISOString()
  let ids = 1
  const session: SurveySession = { id: 1, title: BRAND.sessionTitle, year: 2027, status: 'active', createdAt: now() }
  const participants: Participant[] = []
  const responses: SurveyResponse[] = []
  const results: AIResult[] = []
  const listeners = new Set<() => void>()
  const changed = (): void => listeners.forEach((l) => l())
  const sources = new Map<number, PhotoSource>()
  let settings: Settings = {
    aiEngine: 'mock',
    ollamaUrl: 'http://127.0.0.1:11434',
    ollamaModel: '',
    micDeviceId: '',
    allowTyping: true,
    staffPassword: BRAND.staffPassword
  }
  const engine = new ReaderEngine()

  const row = (p: Participant): ParticipantRow => {
    const r = results.find((x) => x.participantId === p.id)
    return {
      ...p,
      answeredCount: responses.filter((x) => x.participantId === p.id && !x.skipped).length,
      result: r ? { id: r.id, status: r.status, keyword: r.resolution.keyword } : null
    }
  }

  const analyze = async (participantId: number): Promise<AIResult> => {
    const p = participants.find((x) => x.id === participantId)!
    const answers = Object.fromEntries(
      QUESTION_IDS.map((q) => {
        const r = responses.find((x) => x.participantId === participantId && x.questionId === q)
        return [q, r && !r.skipped ? r.transcript : '']
      })
    ) as SurveyInput['answers']
    const out = await engine.analyzeSurvey({ participantName: p.name, gender: p.gender ?? undefined, set: await api.survey.begin(p.id), answers })
    const existing = results.findIndex((r) => r.participantId === participantId)
    const result: AIResult = {
      id: ids++,
      participantId,
      sessionId: 1,
      ...out,
      engine: 'mock',
      // Cards go to the wall immediately; organisers can hide one afterwards.
      status: 'approved',
      isApproved: true,
      createdAt: now()
    }
    if (existing >= 0) results.splice(existing, 1)
    results.push(result)
    changed()
    return result
  }

  const api: AppApi = {
    sessions: {
      list: async () => [session],
      active: async () => session,
      create: async () => session,
      setStatus: async (_id, status) => {
        session.status = status
      }
    },
    participants: {
      list: async () => participants.map(row),
      create: async ({ name, gender, photo, notes }) => {
        const p: Participant = { id: ids++, name, gender, photo: photo ?? null, photoPath: null, notes: notes ?? '', questionSet: null, hidden: false, isDemo: false, createdAt: now() }
        participants.push(p)
        changed()
        return p
      },
      update: async (id, patch) => {
        const p = participants.find((x) => x.id === id)!
        Object.assign(p, patch)
        changed()
        return p
      },
      removeBackground: async () => null,
      photoSource: async (id) => {
        const photo = participants.find((x) => x.id === id)?.photo
        return sources.get(id) ?? (photo ? { image: photo, frame: null } : null)
      },
      setPhoto: async (id, photo, source) => {
        if (source) sources.set(id, source)
        else sources.delete(id)
        const p = participants.find((x) => x.id === id)!
        p.photo = photo
        changed()
        return p
      },
      remove: async (id) => {
        participants.splice(participants.findIndex((x) => x.id === id), 1)
        changed()
      },
      // Folder import needs the desktop app (file system access).
      importPhotos: async () => null
    },
    survey: {
      begin: async (id) => {
        const p = participants.find((x) => x.id === id)!
        return (p.questionSet ??= SET_IDS[participants.filter((x) => x.questionSet).length % SET_IDS.length])
      },
      transcribe: async () => ({ ok: false, text: '', reason: 'unavailable' }),
      prepare: async () => {},
      saveAnswer: async (input) => {
        const i = responses.findIndex((r) => r.participantId === input.participantId && r.questionId === input.questionId)
        if (i >= 0) responses.splice(i, 1)
        const response: SurveyResponse = {
          id: ids++,
          participantId: input.participantId,
          sessionId: input.sessionId,
          questionId: input.questionId,
          audioPath: input.audio ? 'memory' : null,
          transcript: input.transcript ?? '',
          skipped: input.skipped,
          createdAt: now()
        }
        responses.push(response)
        return { response }
      },
      answers: async (pid) => responses.filter((r) => r.participantId === pid),
      audio: async () => null,
      deleteAudio: async () => 0
    },
    ai: { analyze: (pid) => analyze(pid) },
    results: {
      list: async () =>
        results.map((r): ResultRow => {
          const p = participants.find((x) => x.id === r.participantId)!
          return { ...r, participantName: p.name, photo: p.photo, isDemo: p.isDemo, questionSet: p.questionSet }
        }),
      forParticipant: async (pid) => results.find((r) => r.participantId === pid) ?? null,
      setStatus: async (id, status) => {
        const r = results.find((x) => x.id === id)!
        r.status = status
        r.isApproved = status === 'approved'
        changed()
      }
    },
    wall: {
      admit: async () => undefined,
      close: async () => undefined,
      isOpen: async () => false,
      cards: async () =>
        results
          .filter((r) => r.isApproved)
          .map((r): WallCard => {
            const p = participants.find((x) => x.id === r.participantId)!
            return { id: r.id, name: p.name, photo: p.photo, resolution: r.resolution }
          }),
      open: async () => {
        window.open('?view=wall', '_blank')
      }
    },
    files: {
      savePng: async (dataUrl, name) => {
        const a = document.createElement('a')
        a.href = dataUrl
        a.download = name
        a.click()
        return name
      },
      chooseFolder: async () => 'downloads',
      writePng: async (_f, name, dataUrl) => api.files.savePng(dataUrl, name).then(() => name),
      reveal: async () => {},
      fullSize: async () => {}
    },
    settings: {
      speechStatus: async () => ({ installed: false, ready: false }),
      modelStatus: async () => ({ ok: false, hasModel: false }),
      get: async () => settings,
      set: async (patch) => (settings = { ...settings, ...patch })
    },
    demo: {
      seed: async () => {
        for (const d of DEMO_PROFILES) {
          const p = await api.participants.create({ name: `${d.name} ${DEMO_LABEL}`, gender: d.gender })
          p.isDemo = true
          p.questionSet = d.set
          for (const q of QUESTION_IDS) {
            await api.survey.saveAnswer({ participantId: p.id, sessionId: 1, questionId: q, transcript: d.answers[q], skipped: false })
          }
          await analyze(p.id)
        }
        return DEMO_PROFILES.length
      },
      clear: async () => {
        const demo = participants.filter((p) => p.isDemo)
        for (const p of demo) await api.participants.remove(p.id)
        return demo.length
      }
    },
    onDataChanged: (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    }
  }
  // `?reel` (browser preview only): made-up people with drawn avatars, for the promo video. No real members.
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('reel')) void seedReel(api, analyze)

  return api
}

/** People still to answer (shown in the name picker); a few made-up demo profiles are already on the wall. */
const REEL_PEOPLE = ['فادي', 'رامز', 'جيهان', 'بيير', 'تريزا', 'مادونا', 'نيفين', 'مارك', 'ليندا']
const REEL_DONE = DEMO_PROFILES.slice(1, 4)
const AVATAR_COLORS = [
  ['#d6b66f', '#7a5a22'],
  ['#8fb3e0', '#2b4a78'],
  ['#e2a3b6', '#7a3550'],
  ['#9fd3b6', '#2d6a4f'],
  ['#c9a7e8', '#553a7a'],
  ['#f0c08a', '#8a4b1f']
]

/** Placeholder avatar: the first letter on a soft gradient (no photos of real people). */
export function letterAvatar(name: string, i: number): string {
  const [a, b] = AVATAR_COLORS[i % AVATAR_COLORS.length]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><text x="120" y="150" font-family="Cairo, sans-serif" font-size="110" font-weight="700" fill="#0b1220" fill-opacity="0.78" text-anchor="middle">${name[0]}</text></svg>`
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`
}

async function seedReel(api: AppApi, analyze: (id: number) => Promise<AIResult>): Promise<void> {
  for (const [i, d] of REEL_DONE.entries()) {
    const p = await api.participants.create({ name: d.name, gender: d.gender, photo: letterAvatar(d.name, i + 3) })
    p.questionSet = d.set
    for (const q of QUESTION_IDS) await api.survey.saveAnswer({ participantId: p.id, sessionId: 1, questionId: q, transcript: d.answers[q], skipped: false })
    await analyze(p.id)
  }
  for (const [i, name] of REEL_PEOPLE.entries()) await api.participants.create({ name, gender: null, photo: letterAvatar(name, i) })
}
