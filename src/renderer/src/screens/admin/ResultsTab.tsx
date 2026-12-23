import { Check, ChevronDown, Loader2, Play, RefreshCw, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ResultRow, ReviewStatus, SurveyResponse } from '@shared/api'
import { QUESTION_SETS, type SetId } from '@shared/questions'
import { ResolutionCard } from '@/components/card/ResolutionCard'
import { genderize } from '@shared/ai/arabic'
import { api } from '@/lib/api'
import { useApp } from '@/store/app'
import { Title, statusBadge, useDataVersion } from './Admin'

function Answers({ participantId, sessionId, set }: { participantId: number; sessionId: number; set: SetId }): React.JSX.Element {
  const [answers, setAnswers] = useState<SurveyResponse[] | null>(null)
  const audio = useRef<HTMLAudioElement>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    api.survey.answers(participantId, sessionId).then(setAnswers)
  }, [participantId, sessionId])

  const play = async (r: SurveyResponse): Promise<void> => {
    const buf = await api.survey.audio(r.id)
    if (!buf || !audio.current) return setMsg('التسجيل ده مش موجود (يمكن اتمسح).')
    audio.current.src = URL.createObjectURL(new Blob([buf]))
    void audio.current.play()
  }

  if (!answers) return <div className="text-xs text-mist">...</div>
  return (
    <div className="space-y-3">
      {QUESTION_SETS[set].map((q) => {
        const a = answers.find((x) => x.questionId === q.id)
        return (
          <div key={q.id} className="rounded-xl bg-white/[0.03] p-3">
            <div className="flex items-center justify-between text-xs text-gold">
              <span>
                {q.number}. {genderize(q.question, false)}
              </span>
              {a?.audioPath && (
                <button onClick={() => void play(a)} className="flex items-center gap-1 text-mist hover:text-cream">
                  <Play className="h-3 w-3" /> اسمع
                </button>
              )}
            </div>
            <div className="mt-1 text-sm leading-relaxed text-cream/85">
              {!a || a.skipped ? <span className="text-mist">(عدّى السؤال)</span> : a.transcript || <span className="text-mist">(تسجيل صوتي من غير نص)</span>}
            </div>
          </div>
        )
      })}
      {msg && <div className="text-xs text-rose">{msg}</div>}
      <audio ref={audio} />
    </div>
  )
}

export function ResultsTab(): React.JSX.Element {
  const session = useApp((s) => s.session)!
  const version = useDataVersion()
  const [rows, setRows] = useState<ResultRow[]>([])
  const [filter, setFilter] = useState<ReviewStatus | 'all'>('all')
  const [open, setOpen] = useState<number | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  useEffect(() => {
    api.results.list(session.id).then(setRows)
  }, [session.id, version])

  const shown = useMemo(() => rows.filter((r) => filter === 'all' || r.status === filter), [rows, filter])
  const count = (s: ReviewStatus): number => rows.filter((r) => r.status === s).length

  const setStatus = async (r: ResultRow, s: ReviewStatus): Promise<void> => {
    await api.results.setStatus(r.id, s)
  }

  const regenerate = async (r: ResultRow): Promise<void> => {
    setBusy(r.id)
    try {
      await api.ai.analyze(r.participantId, session.id)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <Title sub="كل كارت بيطلع على شاشة العرض أول ما يتعمل. لو فيه كارت مش مناسب تقدر تخفيه. التحليل الشخصي مش بيظهر للناس أبداً، الكارت بس.">النتايج</Title>
      <div className="mb-5 flex gap-2 text-sm">
        {(
          [
            ['all', `الكل (${rows.length})`],
            ['approved', `ظاهر على شاشة العرض (${count('approved')})`],
            ['pending', `لسه مع صاحبه (${count('pending')})`],
            ['rejected', `مخفي (${count('rejected')})`]
          ] as const
        ).map(([f, l]) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-4 py-1.5 ${filter === f ? 'bg-gold/20 text-gold-soft' : 'text-mist hover:bg-white/5'}`}>
            {l}
          </button>
        ))}
      </div>

      {shown.length === 0 && <div className="rounded-2xl border border-dashed border-white/10 p-12 text-center text-mist">مفيش نتايج هنا.</div>}

      <div className="space-y-3">
        {shown.map((r) => (
          <div key={r.id} className="glass overflow-hidden rounded-2xl">
            <div className="flex items-center gap-4 p-4">
              {r.photo ? <img src={r.photo} className="h-11 w-11 rounded-full object-cover" alt="" /> : <div className="h-11 w-11 rounded-full bg-white/5" />}
              <div className="min-w-0 flex-1">
                <div className="font-bold text-cream">
                  {r.participantName} {r.isDemo && <span className="text-xs text-amber-300">(تجريبي)</span>}
                </div>
                <div className="font-serif ltr truncate text-right text-sm italic text-gold-soft/80">{r.resolution.title}</div>
              </div>
              <span className="font-en text-xs tracking-[0.2em] text-gold">{r.resolution.keyword}</span>
              {r.confidence === 'limited' && <span className="rounded-full bg-white/5 px-2 py-1 text-[11px] text-mist">إجابات قليلة</span>}
              {statusBadge(r.status)}
              <div className="flex gap-1">
                {r.status !== 'approved' ? (
                  <button onClick={() => void setStatus(r, 'approved')} className="flex items-center gap-1 rounded-lg bg-emerald-400/10 px-3 py-2 text-xs text-emerald-300 hover:bg-emerald-400/20">
                    <Check className="h-4 w-4" /> {r.status === 'pending' ? 'اعرضه' : 'اعرضه تاني'}
                  </button>
                ) : (
                  <button onClick={() => void setStatus(r, 'rejected')} className="flex items-center gap-1 rounded-lg bg-rose/10 px-3 py-2 text-xs text-rose hover:bg-rose/20">
                    <X className="h-4 w-4" /> اخفي من شاشة العرض
                  </button>
                )}
                <button onClick={() => setOpen(open === r.id ? null : r.id)} className="rounded-lg p-2 text-mist hover:bg-white/5" title="التفاصيل">
                  <ChevronDown className={`h-4 w-4 transition ${open === r.id ? 'rotate-180' : ''}`} />
                </button>
              </div>
            </div>
            {open === r.id && (
              <div className="grid grid-cols-[1fr_1fr_auto] gap-6 border-t border-white/5 p-5">
                <div>
                  <div className="mb-2 text-xs font-bold text-gold">التحليل الشخصي (خاص)</div>
                  <div className="font-serif ltr text-right italic text-gold-soft">{r.reflection.title}</div>
                  <p className="mt-2 text-sm leading-loose text-cream/85">{r.reflection.summary}</p>
                  {(
                    [
                      ['نقط القوة', r.reflection.strengths],
                      ['التحديات', r.reflection.challenges],
                      ['التغيير', r.reflection.desiredChanges]
                    ] as const
                  ).map(([l, items]) =>
                    items.length ? (
                      <div key={l} className="mt-3 text-sm">
                        <span className="text-mist">{l}: </span>
                        <span className="text-cream/80">{items.join(' · ')}</span>
                      </div>
                    ) : null
                  )}
                  <div className="mt-3 text-sm">
                    <span className="text-mist">الاتجاه: </span>
                    <span className="text-gold-soft">{r.reflection.direction}</span>
                  </div>
                  <div className="mt-4 text-[11px] text-mist">المحرك: {r.engine}</div>
                  <button
                    onClick={() => void regenerate(r)}
                    disabled={busy === r.id}
                    className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs text-mist hover:text-cream"
                  >
                    {busy === r.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} اعمل النتيجة من جديد
                  </button>
                </div>
                <div>
                  <div className="mb-2 text-xs font-bold text-gold">الإجابات</div>
                  <Answers participantId={r.participantId} sessionId={session.id} set={r.questionSet ?? 'A'} />
                </div>
                <div style={{ width: 540 * 0.5, height: 675 * 0.5 }}>
                  <div style={{ transform: 'scale(0.5)', transformOrigin: 'top right' }}>
                    <ResolutionCard name={r.participantName} photo={r.photo} resolution={r.resolution} />
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
