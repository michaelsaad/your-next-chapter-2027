import { Camera, FolderInput, Loader2, Pencil, Plus, Search, Trash2, UserRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Gender, ParticipantRow } from '@shared/api'
import { BRAND } from '@shared/brand'
import { searchNames } from '@shared/nameSearch'
import { api } from '@/lib/api'
import { type PreparedPhoto, pickImageFile, preparePhoto } from '@/lib/image'
import { useApp } from '@/store/app'
import { PersonEditor } from './PersonEditor'
import { Title, statusBadge, useDataVersion } from './Admin'

type Filter = 'all' | 'done' | 'pending' | 'hidden'

export function ParticipantsTab(): React.JSX.Element {
  const session = useApp((s) => s.session)!
  const version = useDataVersion()
  const [rows, setRows] = useState<ParticipantRow[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [name, setName] = useState('')
  const [gender, setGender] = useState<Gender | null>(null)
  const [notes, setNotes] = useState('')
  const [newPhoto, setNewPhoto] = useState<PreparedPhoto | 'working' | null>(null)
  const [editing, setEditing] = useState<ParticipantRow | null>(null)
  const [query, setQuery] = useState('')
  const [msg, setMsg] = useState('')
  const [importing, setImporting] = useState(false)

  useEffect(() => {
    api.participants.list(session.id).then(setRows)
  }, [session.id, version])

  const shown = useMemo(
    () => searchNames(rows.filter((r) => (filter === 'all' ? true : filter === 'hidden' ? r.hidden : filter === 'done' ? Boolean(r.result) : !r.result)), query),
    [rows, filter, query]
  )

  const add = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!name.trim() || newPhoto === 'working') return
    const p = await api.participants.create({ name: name.trim(), gender, notes: notes.trim() })
    if (newPhoto) await api.participants.setPhoto(p.id, newPhoto.avatar, newPhoto.source)
    setName('')
    setGender(null)
    setNotes('')
    setNewPhoto(null)
  }

  const pickNewPhoto = async (): Promise<void> => {
    const f = await pickImageFile()
    if (!f) return
    setNewPhoto('working')
    try {
      setNewPhoto(await preparePhoto(f))
    } catch {
      setNewPhoto(null)
      setMsg('الصورة دي مش راضية تتفتح، جرّب صورة تانية')
    }
  }

  const importFolder = async (): Promise<void> => {
    setImporting(true)
    setMsg('')
    try {
      const res = await api.participants.importPhotos()
      if (res) {
        const parts = [`اتضاف ${res.added}`]
        if (res.skipped) parts.push(`${res.skipped} موجودين قبل كده`)
        if (res.failed) parts.push(`${res.failed} صورة مااتقرتش`)
        setMsg(parts.join(' · '))
      } else if (!window.api) {
        setMsg('الاستيراد من فولدر شغال في برنامج الديسكتوب بس')
      }
    } catch {
      setMsg('حصلت مشكلة في الاستيراد، جرّب تاني')
    } finally {
      setImporting(false)
    }
  }

  const remove = async (r: ParticipantRow): Promise<void> => {
    if (!confirm(`هتمسح ${r.name} وكل إجاباته ونتيجته. متأكد؟`)) return
    await api.participants.remove(r.id)
  }

  const toggleHidden = async (r: ParticipantRow): Promise<void> => {
    await api.participants.update(r.id, { hidden: !r.hidden })
    setMsg(r.hidden ? `${r.name} ظاهر دلوقتي` : `${r.name} اتخفى، وبياناته محفوظة`)
  }

  const clearAudio = async (r: ParticipantRow): Promise<void> => {
    const n = await api.survey.deleteAudio(r.id, session.id)
    setMsg(n ? `اتمسح ${n} تسجيل لـ ${r.name}` : `مفيش تسجيلات محفوظة لـ ${r.name}`)
  }

  const hidden = rows.filter((r) => r.hidden).length
  const done = rows.filter((r) => r.result && !r.hidden).length

  return (
    <div>
      {editing && <PersonEditor person={editing} onClose={() => setEditing(null)} />}
      <Title sub={`${rows.length - hidden} مشارك · ${done} خلصوا · ${rows.length - hidden - done} لسه${hidden ? ` · ${hidden} مخفي` : ''}`}>المشاركين</Title>

      <form onSubmit={add} className="glass mb-6 flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <button
          type="button"
          onClick={() => void pickNewPhoto()}
          className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-dashed border-white/20 bg-ink/60 text-mist hover:border-gold/60"
          title="صورة (اختياري)"
        >
          {newPhoto === 'working' ? <Loader2 className="h-4 w-4 animate-spin" /> : newPhoto ? <img src={newPhoto.avatar} className="h-full w-full object-cover" alt="" /> : <Camera className="h-4 w-4" />}
        </button>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="اسم مشارك جديد"
          className="min-w-60 flex-1 rounded-xl border border-white/10 bg-ink/60 px-4 py-2.5 text-cream outline-none focus:border-gold/60"
        />
        {(['m', 'f'] as const).map((g) => (
          <button
            type="button"
            key={g}
            onClick={() => setGender(gender === g ? null : g)}
            className={`rounded-xl border px-4 py-2.5 text-sm ${gender === g ? 'border-gold bg-gold/15 text-gold-soft' : 'border-white/10 text-mist'}`}
          >
            {g === 'm' ? 'شاب' : 'شابة'}
          </button>
        ))}
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={`ملاحظات قصيرة (اختياري، لل${BRAND.team} بس)`}
          className="min-w-60 flex-1 rounded-xl border border-white/10 bg-ink/60 px-4 py-2.5 text-sm text-cream outline-none focus:border-gold/60"
        />
        <button className="btn-gold flex items-center gap-2 rounded-xl px-5 py-2.5 font-bold">
          <Plus className="h-4 w-4" /> إضافة
        </button>
        <button
          type="button"
          disabled={importing}
          onClick={() => void importFolder()}
          className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm text-mist hover:border-gold/50 hover:text-cream disabled:opacity-50"
          title="كل صورة في الفولدر بتبقى مشارك، والاسم من اسم الملف"
        >
          <FolderInput className="h-4 w-4" /> {importing ? 'بنستورد...' : 'استورد صور من فولدر'}
        </button>
      </form>

      <div className="mb-4 flex items-center gap-2 text-sm">
        {(
          [
            ['all', 'الكل'],
            ['done', 'خلصوا'],
            ['pending', 'لسه'],
            ['hidden', 'مخفيين']
          ] as const
        ).map(([f, l]) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-4 py-1.5 ${filter === f ? 'bg-gold/20 text-gold-soft' : 'text-mist hover:bg-white/5'}`}>
            {l}
          </button>
        ))}
        <label className="flex items-center gap-2 rounded-full border border-white/10 px-4 py-1.5 text-mist focus-within:border-gold/60">
          <Search className="h-4 w-4" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="دوّر باسم" className="w-40 bg-transparent text-cream outline-none" />
        </label>
        {msg && <span className="mr-auto text-xs text-emerald-300">{msg}</span>}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 p-12 text-center text-mist">
          مفيش مشاركين هنا لسه. ضيف أسماء من فوق، أو استورد فولدر الصور، أو حمّل بيانات تجريبية من الإعدادات.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/5">
          <table className="w-full text-right text-sm">
            <thead className="bg-white/5 text-xs text-mist">
              <tr>
                <th className="px-4 py-3">المشارك</th>
                <th className="px-4 py-3">الإجابات</th>
                <th className="px-4 py-3">النتيجة</th>
                <th className="px-4 py-3">الكلمة</th>
                <th className="px-4 py-3">إظهار</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-white/5 hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className={`flex items-center gap-3 ${r.hidden ? 'opacity-40' : ''}`}>
                      <button onClick={() => setEditing(r)} className="group relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-white/5" title="تعديل الصورة والاسم">
                        {r.photo ? <img src={r.photo} className="h-full w-full object-cover" alt="" /> : <UserRound className="m-auto h-5 w-5 text-mist" />}
                        <span className="absolute inset-0 hidden items-center justify-center bg-black/50 group-hover:flex">
                          <Camera className="h-4 w-4" />
                        </span>
                      </button>
                        <div>
                          <div className="font-bold text-cream">{r.name}</div>
                          <div className="text-xs text-mist">
                            {r.gender === 'm' ? 'شاب' : r.gender === 'f' ? 'شابة' : ''} {r.isDemo && <span className="text-amber-300">· بيانات تجريبية</span>}
                          </div>
                          {r.notes && <div className="max-w-72 truncate text-xs text-mist/80">📝 {r.notes}</div>}
                        </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-mist">{r.answeredCount} / 4</td>
                  <td className="px-4 py-3">{statusBadge(r.result?.status ?? null)}</td>
                  <td className="font-en px-4 py-3 text-xs tracking-widest text-gold">{r.result?.keyword ?? ''}</td>
                  <td className="px-4 py-3">
                    <button
                      role="switch"
                      aria-checked={!r.hidden}
                      aria-label={`إظهار ${r.name}`}
                      onClick={() => void toggleHidden(r)}
                      title={r.hidden ? 'مخفي: دوس عشان يظهر' : 'ظاهر: دوس عشان تخفيه من قايمة الأسماء والشاشة الكبيرة'}
                      className="flex items-center gap-2"
                    >
                      <span className={`flex h-6 w-11 rounded-full p-0.5 transition ${r.hidden ? 'justify-end bg-white/15' : 'justify-start bg-gold'}`}>
                        <span className="h-5 w-5 rounded-full bg-cream shadow" />
                      </span>
                      <span className={`w-10 text-xs ${r.hidden ? 'text-mist' : 'text-gold-soft'}`}>{r.hidden ? 'مخفي' : 'ظاهر'}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1 text-mist">
                      <button onClick={() => setEditing(r)} className="flex items-center gap-2 rounded-lg border border-gold/30 px-3 py-1.5 text-gold-soft hover:bg-gold/10" title="تعديل الاسم والصورة">
                        <Pencil className="h-4 w-4" /> تعديل
                      </button>
                      <button onClick={() => void clearAudio(r)} className="rounded-lg p-2 text-xs hover:bg-white/5 hover:text-cream" title="مسح التسجيلات الصوتية">
                        🎙️✕
                      </button>
                      <button onClick={() => void remove(r)} className="rounded-lg p-2 hover:bg-white/5 hover:text-rose" title="مسح المشارك">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
