import { Database, Lock, Mic, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Settings } from '@shared/api'
import { BRAND } from '@shared/brand'
import { api } from '@/lib/api'
import { listMicrophones } from '@/lib/recorder'
import { useApp } from '@/store/app'
import { Title } from './Admin'

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <label className="block">
      <div className="mb-1.5 text-sm text-cream">{label}</div>
      {children}
      {hint && <div className="mt-1 text-xs text-mist">{hint}</div>}
    </label>
  )
}

const input = 'w-full rounded-xl border border-white/10 bg-ink/60 px-4 py-2.5 text-cream outline-none focus:border-gold/60'

export function SettingsTab(): React.JSX.Element {
  const session = useApp((s) => s.session)!
  const [model, setModel] = useState<{ ok: boolean; hasModel: boolean } | null>(null)
  const [speech, setSpeech] = useState<{ installed: boolean; ready: boolean } | null>(null)
  const [s, setS] = useState<Settings | null>(null)
  const [mics, setMics] = useState<MediaDeviceInfo[]>([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.settings.get().then(setS)
    listMicrophones().then(setMics).catch(() => setMics([]))
  }, [])

  useEffect(() => {
    const check = (): void => void api.settings.speechStatus().then(setSpeech)
    check()
    const timer = setInterval(check, 4000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (s?.aiEngine !== 'ollama') return
    const check = (): void => void api.settings.modelStatus().then(setModel).catch(() => setModel({ ok: false, hasModel: false }))
    check()
    const timer = setInterval(check, 5000)
    return () => clearInterval(timer)
  }, [s?.aiEngine])

  const save = async (patch: Partial<Settings>): Promise<void> => setS(await api.settings.set(patch))

  if (!s) return <div />
  const ready = model?.ok && model.hasModel

  return (
    <div className="max-w-3xl space-y-6">
      <Title>الإعدادات</Title>

      <section className="glass space-y-5 rounded-2xl p-6">
        <div className="flex items-center gap-2 font-bold text-gold">
          <Sparkles className="h-5 w-5" /> محرك التحليل
        </div>
        <Field label="المحرك" hint="الموديل شغال على الجهاز ده من غير نت، وبيقرا كلام الشخص ويفهم شخصيته. لو وقف، البرنامج بيكمل من غيره.">
          <select value={s.aiEngine} onChange={(e) => void save({ aiEngine: e.target.value as Settings['aiEngine'] })} className={input}>
            <option value="mock">من غير موديل (كلمات مفتاحية)</option>
            <option value="ollama">موديل محلي (Ollama)</option>
          </select>
        </Field>
        {s.aiEngine === 'ollama' && model && (
          <div className={`rounded-xl px-4 py-2 text-sm font-semibold ${ready ? 'bg-emerald-400/10 text-emerald-300' : 'bg-amber-400/10 text-amber-300'}`}>
            {ready ? '● الموديل شغال وجاهز' : model.ok ? '● Ollama شغال بس الموديل ده مش نازل' : '● Ollama مقفول. افتحه من قايمة Start، ولحد ما يفتح البرنامج هيكمل من غيره'}
          </div>
        )}
        {s.aiEngine === 'ollama' && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="عنوان Ollama">
              <input className={`${input} ltr`} value={s.ollamaUrl} onChange={(e) => setS({ ...s, ollamaUrl: e.target.value })} onBlur={() => void save({ ollamaUrl: s.ollamaUrl })} />
            </Field>
            <Field label="الموديل">
              <input className={`${input} ltr`} value={s.ollamaModel} onChange={(e) => setS({ ...s, ollamaModel: e.target.value })} onBlur={() => void save({ ollamaModel: s.ollamaModel })} />
            </Field>
          </div>
        )}
        <div className="text-sm text-cream">
          تحويل الصوت لكلام
          <div className={`mt-1.5 rounded-xl px-4 py-2 font-semibold ${speech?.ready ? 'bg-emerald-400/10 text-emerald-300' : 'bg-amber-400/10 text-amber-300'}`}>
            {!speech ? '...' : speech.ready ? '● شغال، والكلام بيتكتب لوحده' : speech.installed ? '● بيفتح، استنى ثواني' : '● مش متركب، فلازم الناس تكتب إجاباتها'}
          </div>
        </div>
      </section>

      <section className="glass space-y-5 rounded-2xl p-6">
        <div className="flex items-center gap-2 font-bold text-gold">
          <Mic className="h-5 w-5" /> المايك والإجابات
        </div>
        <Field label="المايك" hint={mics.length && !mics[0].label ? 'أسماء المايكات هتظهر بعد أول تسجيل.' : undefined}>
          <select value={s.micDeviceId} onChange={(e) => void save({ micDeviceId: e.target.value })} className={input}>
            <option value="">المايك الافتراضي</option>
            {mics.map((m, i) => (
              <option key={m.deviceId || i} value={m.deviceId}>
                {m.label || `مايك ${i + 1}`}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-3">
          <input type="checkbox" checked={s.allowTyping} onChange={(e) => void save({ allowTyping: e.target.checked })} className="h-5 w-5 accent-[#d6b66f]" />
          <span className="text-cream">اسمح للمشاركين يكتبوا بدل ما يسجلوا (وضع التجربة)</span>
        </label>
      </section>

      <section className="glass space-y-5 rounded-2xl p-6">
        <div className="flex items-center gap-2 font-bold text-gold">
          <Lock className="h-5 w-5" /> باسورد ال{BRAND.team}
        </div>
        <Field label="الباسورد" hint="بيفتح اللوحة دي وتعديل الأسماء والصور.">
          <input
            className={`${input} ltr`}
            value={s.staffPassword}
            onChange={(e) => setS({ ...s, staffPassword: e.target.value })}
            onBlur={() => (s.staffPassword.trim() ? void save({ staffPassword: s.staffPassword.trim() }) : void api.settings.get().then(setS))}
          />
        </Field>
      </section>

      <section className="glass space-y-4 rounded-2xl p-6">
        <div className="flex items-center gap-2 font-bold text-gold">
          <Database className="h-5 w-5" /> بيانات تجريبية
        </div>
        <p className="text-sm leading-relaxed text-mist">
          بيضيف 5 مشاركين وهميين (مكتوب جنب اسمهم «تجريبي») بإجابات وشخصيات مختلفة. بيتعملهم نتايج على طول عشان تجرب المراجعة وشاشة العرض.
        </p>
        <div className="flex gap-3">
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              const n = await api.demo.seed(session.id)
              setMsg(`اتضاف ${n} مشاركين تجريبيين`)
              setBusy(false)
            }}
            className="btn-gold rounded-xl px-5 py-2.5 font-bold disabled:opacity-50"
          >
            حمّل البيانات التجريبية
          </button>
          <button
            onClick={async () => {
              if (!confirm('هتمسح كل المشاركين التجريبيين ونتايجهم. متأكد؟')) return
              const n = await api.demo.clear()
              setMsg(`اتمسح ${n} مشارك تجريبي`)
            }}
            className="flex items-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-mist hover:text-rose"
          >
            <Trash2 className="h-4 w-4" /> امسح التجريبي
          </button>
        </div>
        {msg && <div className="text-sm text-emerald-300">{msg}</div>}
      </section>
    </div>
  )
}
