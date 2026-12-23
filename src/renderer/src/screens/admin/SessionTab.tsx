import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { SessionStatus, SurveySession } from '@shared/api'
import { api } from '@/lib/api'
import { useApp } from '@/store/app'
import { Title, useDataVersion } from './Admin'

const STATUS_LABEL: Record<SessionStatus, string> = { draft: 'مسودة', active: 'شغالة', closed: 'مقفولة' }

export function SessionTab(): React.JSX.Element {
  const { session, setSession } = useApp()
  const version = useDataVersion()
  const [sessions, setSessions] = useState<SurveySession[]>([])
  const [title, setTitle] = useState('')
  const [year, setYear] = useState(2027)

  useEffect(() => {
    api.sessions.list().then(setSessions)
  }, [version])

  const refresh = async (): Promise<void> => {
    setSessions(await api.sessions.list())
    setSession(await api.sessions.active())
  }

  const create = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!title.trim()) return
    await api.sessions.create(title.trim(), year)
    setTitle('')
    await refresh()
  }

  const setStatus = async (id: number, s: SessionStatus): Promise<void> => {
    await api.sessions.setStatus(id, s)
    await refresh()
  }

  return (
    <div className="max-w-3xl">
      <Title sub="الجلسة الشغالة هي اللي المشاركين بيسجلوا فيها وشاشة العرض بتعرض منها. جلسة واحدة بس تبقى شغالة في نفس الوقت.">الجلسة</Title>
      <form onSubmit={create} className="glass mb-6 flex items-center gap-3 rounded-2xl p-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="اسم جلسة جديدة (مثلاً: سهرة رأس السنة)"
          className="flex-1 rounded-xl border border-white/10 bg-ink/60 px-4 py-2.5 text-cream outline-none focus:border-gold/60"
        />
        <input
          type="number"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="w-24 rounded-xl border border-white/10 bg-ink/60 px-3 py-2.5 text-center text-cream outline-none"
        />
        <button className="btn-gold flex items-center gap-2 rounded-xl px-5 py-2.5 font-bold">
          <Plus className="h-4 w-4" /> جلسة جديدة
        </button>
      </form>
      <div className="space-y-2">
        {sessions.map((s) => (
          <div key={s.id} className={`flex items-center gap-4 rounded-2xl border p-4 ${s.id === session?.id ? 'border-gold/40 bg-gold/5' : 'border-white/5'}`}>
            <div className="flex-1">
              <div className="font-bold text-cream">{s.title}</div>
              <div className="text-xs text-mist">
                {s.year} · {new Date(s.createdAt).toLocaleDateString('ar-EG')} · {STATUS_LABEL[s.status]}
              </div>
            </div>
            {s.status !== 'active' && (
              <button onClick={() => void setStatus(s.id, 'active')} className="rounded-xl border border-gold/40 px-4 py-2 text-sm text-gold hover:bg-gold/10">
                شغّلها
              </button>
            )}
            {s.status === 'active' && (
              <button onClick={() => void setStatus(s.id, 'closed')} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-mist hover:text-cream">
                اقفلها
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
