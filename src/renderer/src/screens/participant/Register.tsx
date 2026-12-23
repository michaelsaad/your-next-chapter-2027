import { AnimatePresence, motion } from 'framer-motion'
import { Camera, ChevronLeft, Pencil, Search, UserPlus, UserRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Gender, Participant, ParticipantRow } from '@shared/api'
import { genderize } from '@shared/ai/arabic'
import { searchNames } from '@shared/nameSearch'
import { BRAND } from '@shared/brand'
import { StaffGate } from '@/components/StaffGate'
import { api } from '@/lib/api'
import { type PreparedPhoto, pickImageFile, preparePhoto } from '@/lib/image'
import { useApp } from '@/store/app'
import { useSurvey } from '@/store/survey'
import { PersonEditor } from '../admin/PersonEditor'

type Mode = 'pick' | 'form'

/** Their card is done; a «pending» one still waits for its owner to come back and open it. */
const finished = (p: ParticipantRow): boolean => Boolean(p.result && p.result.status !== 'pending')

export function Register(): React.JSX.Element {
  const { session, setParticipant } = useApp()
  const { setStep, setQuestions, setResult, resume } = useSurvey()
  const [people, setPeople] = useState<ParticipantRow[] | null>(null)
  const [mode, setMode] = useState<Mode>('pick')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<ParticipantRow | null>(null)
  const [name, setName] = useState('')
  const [gender, setGender] = useState<Gender | null>(null)
  const [photo, setPhoto] = useState<string | null>(null)
  const [upload, setUpload] = useState<PreparedPhoto | null>(null)
  const [cutting, setCutting] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [gate, setGate] = useState(false)
  const [already, setAlready] = useState('')
  const g = (s: string): string => genderize(s, gender === 'f')

  useEffect(() => {
    if (!session) return
    api.participants.list(session.id).then((rows) => {
      // People who finished stay in the list, so nobody thinks their name is missing and signs up twice.
      const open = rows.filter((r) => !r.isDemo && !r.hidden).sort((a, b) => Number(finished(a)) - Number(finished(b)) || a.name.localeCompare(b.name, 'ar'))
      setPeople(open)
      if (open.length === 0) setMode('form')
    })
  }, [session])

  const shown = useMemo(() => searchNames(people ?? [], query), [people, query])

  const choose = (p: ParticipantRow): void => {
    if (finished(p)) return setAlready(p.name)
    setAlready('')
    setPicked(p)
    setName(p.name)
    setGender(p.gender)
    setPhoto(p.photo)
    setUpload(null)
    setError('')
    setMode('form')
  }

  /** Name or photo of a ready person was corrected: show it here and in the list. */
  const corrected = (p: Participant): void => {
    if (!picked) return
    const row = { ...picked, ...p }
    choose(row)
    setPeople((rows) => rows?.map((r) => (r.id === row.id ? row : r)) ?? null)
  }

  const startNew = (): void => {
    setPicked(null)
    setName(query.trim())
    setGender(null)
    setPhoto(null)
    setUpload(null)
    setError('')
    setMode('form')
  }

  const backToList = (): void => {
    setPicked(null)
    setError('')
    setMode('pick')
  }

  const addPhoto = async (): Promise<void> => {
    const file = await pickImageFile()
    if (!file) return
    setCutting(true)
    try {
      const p = await preparePhoto(file)
      setUpload(p)
      setPhoto(p.avatar)
    } catch {
      setError('الصورة دي مش راضية تفتح، جرب صورة تانية.')
    } finally {
      setCutting(false)
    }
  }

  const submit = async (e?: React.FormEvent): Promise<void> => {
    e?.preventDefault()
    if (!name.trim()) return setError('اكتب اسمك الأول 🙂')
    if (!gender) return setError('اختار شاب ولا شابة، عشان الأسئلة تكلمك صح 🙂')
    if (!session) return setError(`مفيش جلسة شغالة دلوقتي. كلم حد من ال${BRAND.team}.`)
    setBusy(true)
    setError('')
    try {
      let p
      if (picked) {
        p = await api.participants.update(picked.id, { gender })
      } else {
        p = await api.participants.create({ name: name.trim(), gender })
        if (upload) p = await api.participants.setPhoto(p.id, upload.avatar, upload.source)
      }
      setQuestions(await api.survey.begin(p.id))
      setParticipant(p)
      // Someone who left halfway goes on from where they stopped.
      const waiting = picked?.result ? await api.results.forParticipant(p.id, session.id) : null
      const saved = await api.survey.answers(p.id, session.id)
      if (waiting) {
        setResult(waiting)
        setStep('result')
      } else if (saved.length) resume(saved.map((a) => a.questionId))
      else setStep('intro')
    } catch {
      setError('حصلت مشكلة صغيرة، جرب تاني.')
    } finally {
      setBusy(false)
    }
  }

  if (people === null) return <div className="h-full" />

  return (
    <>
    {/* Outside the form below, so saving here never starts the survey. */}
    {gate && (
      <StaffGate
        onClose={() => setGate(false)}
        onPass={() => {
          setGate(false)
          setEditing(true)
        }}
      />
    )}
    {editing && picked && createPortal(<PersonEditor person={{ ...picked, gender }} self onClose={() => setEditing(false)} onSaved={corrected} />, document.body)}
    <AnimatePresence mode="wait">
      {mode === 'pick' ? (
        <motion.div
          key="pick"
          className="flex h-full min-h-0 flex-col items-center px-6 pt-6"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
        >
          <h2 className="font-display text-5xl text-gold-soft">أهلاً بيك 👋</h2>
          <p className="mt-3 text-lg text-mist">دوّر على اسمك ودوس على صورتك</p>

          <div className="relative mt-6 w-full max-w-md shrink-0">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gold/70" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="اكتب أول حروف من اسمك"
              className="w-full rounded-2xl border border-white/10 bg-ink/60 py-3.5 pl-4 pr-12 text-lg text-cream outline-none transition placeholder:text-mist/50 focus:border-gold/60"
            />
          </div>

          <div className="mt-6 min-h-0 w-full max-w-6xl flex-1 overflow-y-auto pb-6">
            <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-4">
              {shown.map((p, i) => (
                <motion.button
                  key={p.id}
                  type="button"
                  onClick={() => choose(p)}
                  className="group flex flex-col items-center gap-2 rounded-2xl p-2 transition hover:bg-white/5"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: finished(p) ? 0.5 : 1, scale: 1 }}
                  transition={{ delay: Math.min(i, 30) * 0.012 }}
                >
                  <span className="h-24 w-24 overflow-hidden rounded-full border-2 border-gold/30 bg-white/5 shadow-lg transition group-hover:border-gold group-hover:shadow-gold/20">
                    {p.photo ? (
                      <img src={p.photo} className="h-full w-full object-cover" alt="" loading="lazy" />
                    ) : (
                      <UserRound className="m-auto mt-6 h-10 w-10 text-mist" />
                    )}
                  </span>
                  <span className="line-clamp-1 text-base text-cream group-hover:text-gold-soft">{p.name}</span>
                  {finished(p) && <span className="-mt-1.5 text-xs text-emerald-300">تم ✓</span>}
                </motion.button>
              ))}
              <button
                type="button"
                onClick={startNew}
                className="group flex flex-col items-center gap-2 rounded-2xl p-2 transition hover:bg-white/5"
              >
                <span className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-white/20 text-mist transition group-hover:border-gold group-hover:text-gold">
                  <UserPlus className="h-9 w-9" />
                </span>
                <span className="text-base text-mist group-hover:text-gold-soft">مش لاقي اسمك؟</span>
              </button>
            </div>
            {already && (
              <p className="mt-4 text-center text-gold-soft">
                رحلة {already} خلصت قبل كده، والكارت محفوظ. لو فيه غلطة، نادي حد من ال{BRAND.team}.
              </p>
            )}
            {shown.length === 0 && query && <p className="mt-4 text-center text-mist">مالقيناش «{query}»، دوس على «مش لاقي اسمك؟» وسجّل نفسك.</p>}
          </div>
        </motion.div>
      ) : (
        <motion.form
          key="form"
          onSubmit={submit}
          className="flex h-full flex-col items-center justify-center px-6"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
        >
          <h2 className="font-display text-5xl text-gold-soft">{picked ? `أهلاً يا ${picked.name.replace(/\s+\d+$/, '')} 👋` : 'أهلاً بيك 👋'}</h2>
          <p className="mt-3 text-lg text-mist">{picked ? g('{ده إنت؟ اتأكد وابدأ|دي إنتي؟ اتأكدي وابدأي}') : 'قبل ما نبدأ، عرفنا بنفسك'}</p>

          <div className="glass mt-10 w-full max-w-xl rounded-3xl p-8">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => (picked ? setGate(true) : void addPhoto())}
                className="group relative h-28 w-28 shrink-0 overflow-hidden rounded-full border border-dashed border-gold/50 bg-white/5 transition hover:border-gold"
                aria-label={picked ? 'تعديل الصورة' : 'إضافة صورة'}
              >
                {cutting ? (
                  <span className="text-xs text-mist">بنظبط الصورة...</span>
                ) : photo ? (
                  <img src={photo} className="h-full w-full object-cover" alt="" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-1 text-mist group-hover:text-gold">
                    <Camera className="h-7 w-7" />
                    <span className="text-xs">صورة (اختياري)</span>
                  </div>
                )}
              </button>
              <div className="flex-1">
                <label className="mb-2 block text-sm text-mist" htmlFor="pname">
                  اسمك
                </label>
                {picked ? (
                  <>
                    <div className="rounded-2xl border border-gold/30 bg-ink/60 px-5 py-4 text-xl text-cream">{picked.name}</div>
                    <button type="button" onClick={() => setGate(true)} className="mt-3 flex items-center gap-2 rounded-full border border-white/10 px-4 py-1.5 text-xs text-mist transition hover:border-gold/40 hover:text-gold-soft">
                      <Pencil className="h-3.5 w-3.5" /> في غلطة؟ نادي حد من ال{BRAND.team} يعدّلها
                    </button>
                  </>
                ) : (
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gold/70" />
                    <input
                      id="pname"
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="اكتب اسمك"
                      className="w-full rounded-2xl border border-white/10 bg-ink/60 py-4 pl-4 pr-12 text-xl text-cream outline-none transition placeholder:text-mist/50 focus:border-gold/60"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="mt-7">
              <div className="mb-2 text-sm text-mist">عشان نكلمك صح 😄</div>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ['m', 'شاب'],
                    ['f', 'شابة']
                  ] as const
                ).map(([g, label]) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`rounded-2xl border py-3 text-lg transition ${
                      gender === g ? 'border-gold bg-gold/15 text-gold-soft' : 'border-white/10 text-mist hover:border-white/30'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {error && <div className="mt-5 rounded-xl bg-rose/10 px-4 py-2 text-center text-sm text-rose">{error}</div>}
          </div>

          <div className="mt-8 flex items-center gap-4">
            {people.length > 0 && (
              <button type="button" onClick={backToList} className="rounded-full px-6 py-4 text-lg text-mist hover:text-cream">
                {picked ? 'مش أنا' : 'رجوع للأسماء'}
              </button>
            )}
            <motion.button
              type="submit"
              disabled={busy || cutting}
              className="btn-gold flex items-center gap-2 rounded-full px-12 py-4 text-xl font-bold disabled:opacity-60"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              يلا بينا <ChevronLeft className="h-5 w-5" />
            </motion.button>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
    </>
  )
}
