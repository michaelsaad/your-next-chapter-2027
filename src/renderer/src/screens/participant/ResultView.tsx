import confetti from 'canvas-confetti'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Compass, Download, Eye, Heart, Loader2, Mountain, Sparkles, Target } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useFitScale } from '@/lib/useFitScale'
import { CARD_H, CARD_W, ResolutionCard } from '@/components/card/ResolutionCard'
import { Fireworks, type FireworksHandle } from '@/components/Fireworks'
import { PassportStamp } from '@/components/PassportStamp'
import { genderize } from '@shared/ai/arabic'
import { BRAND } from '@shared/brand'
import { api } from '@/lib/api'
import { cardToPng, safeFileName } from '@/lib/exportCard'
import { useApp } from '@/store/app'
import { useSurvey } from '@/store/survey'

function Section({ icon: Icon, title, items, delay }: { icon: typeof Heart; title: string; items: string[]; delay: number }): React.JSX.Element | null {
  if (!items.length) return null
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
      <div className="mb-2 flex items-center gap-2 text-sm font-bold text-gold">
        <Icon className="h-4 w-4" /> {title}
      </div>
      <ul className="space-y-1.5">
        {items.map((s) => (
          <li key={s} className="flex gap-2 leading-relaxed text-cream/90">
            <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold/70" />
            {s}
          </li>
        ))}
      </ul>
    </motion.div>
  )
}

export function ResultView({ onDone }: { onDone: () => void }): React.JSX.Element {
  const participant = useApp((s) => s.participant)
  const result = useSurvey((s) => s.result)
  const g = (s: string): string => genderize(s, participant?.gender === 'f')
  const [phase, setPhase] = useState<'reflection' | 'card' | 'passport'>('reflection')
  const [saving, setSaving] = useState(false)
  const [savedTo, setSavedTo] = useState('')
  const cardRef = useRef<HTMLDivElement>(null)
  const fw = useRef<FireworksHandle>(null)
  const scale = useFitScale(CARD_H, 0.76)

  useEffect(() => {
    if (phase !== 'card') return
    fw.current?.celebrate(9)
    const end = Date.now() + 1800
    const colors = ['#d6b66f', '#f3e2b3', '#ffffff', '#f08aa6']
    const frame = (): void => {
      confetti({ particleCount: 4, angle: 60, spread: 70, origin: { x: 0, y: 0.75 }, colors })
      confetti({ particleCount: 4, angle: 120, spread: 70, origin: { x: 1, y: 0.75 }, colors })
      if (Date.now() < end) requestAnimationFrame(frame)
    }
    frame()
  }, [phase])

  // The card reaches the big screen together with the stamp here, or when the person simply walks away.
  const resultId = result?.id
  useEffect(() => {
    if (resultId !== undefined && phase === 'passport') void api.wall.admit(resultId)
  }, [phase, resultId])

  if (!result || !participant || result.participantId !== participant.id) return <div />
  if (phase === 'passport') return <PassportStamp person={{ id: result.id, name: participant.name, photo: participant.photo }} onDone={onDone} />
  const r = result.reflection

  const exportCard = async (): Promise<void> => {
    if (!cardRef.current) return
    setSaving(true)
    try {
      const png = await cardToPng(cardRef.current)
      const path = await api.files.savePng(png, safeFileName(participant.name))
      if (path) setSavedTo(path)
    } catch {
      setSavedTo('')
      alert(`مقدرناش نحفظ الصورة دلوقتي، بس الكارت محفوظ عندنا وال${BRAND.team} يقدروا يطلعوه.`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative h-full">
      <Fireworks ref={fw} rate={phase === 'card' ? 0.5 : 0} />
      <div className="relative z-10 h-full">
      <AnimatePresence mode="wait">
        {phase === 'reflection' ? (
          <motion.div
            key="reflection"
            className="mx-auto flex h-full max-w-5xl flex-col px-8 pb-8 pt-2"
            exit={{ opacity: 0, scale: 0.97 }}
          >
            <div className="text-center">
              <div className="font-en ltr text-xs uppercase tracking-[0.4em] text-gold/80">Your Story · 2027</div>
              <motion.h2
                className="font-serif ltr mt-2 text-[clamp(1.8rem,3.4vw,2.8rem)] italic text-foil"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
              >
                {r.title}
              </motion.h2>
              {result.confidence === 'limited' && (
                <div className="mx-auto mt-3 w-fit rounded-full bg-white/5 px-4 py-1.5 text-xs text-mist">
                  إجاباتك كانت قصيرة شوية، فدي قراءة مبدئية مش أكتر
                </div>
              )}
            </div>

            <div className="mt-5 grid min-h-0 flex-1 grid-cols-1 content-start gap-5 overflow-y-auto pb-2 md:grid-cols-5">
              <motion.div
                className="glass rounded-3xl p-7 md:col-span-3"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
              >
                <div className="mb-3 flex items-center gap-2 font-bold text-gold">
                  <Eye className="h-5 w-5" /> اللي لاحظناه فيك
                </div>
                <p className="text-lg leading-[2] text-cream/95">{r.summary}</p>
                <motion.div
                  className="mt-6 rounded-2xl border border-gold/25 bg-gold/10 p-5"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1.6 }}
                >
                  <div className="mb-1 flex items-center gap-2 text-sm font-bold text-gold">
                    <Compass className="h-4 w-4" /> اتجاهك في 2027
                  </div>
                  <div className="text-xl font-bold leading-relaxed text-gold-soft">{r.direction}</div>
                </motion.div>
              </motion.div>

              <div className="glass space-y-6 rounded-3xl p-7 md:col-span-2">
                <Section icon={Heart} title="اللي مميزك" items={r.strengths} delay={0.6} />
                <Section icon={Mountain} title={g('{خد|خدي} بالك من')} items={r.challenges} delay={0.9} />
                <Section icon={Target} title="اللي نفسك تغيره" items={r.desiredChanges} delay={1.2} />
                {!r.strengths.length && !r.challenges.length && (
                  <p className="text-sm leading-relaxed text-mist">مقدرناش نطلع تفاصيل أكتر من إجاباتك، وده عادي جداً. حكايتك لسه بتتكتب.</p>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-center">
              <motion.button
                className="btn-gold flex items-center gap-3 rounded-full px-12 py-4 text-xl font-bold"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 2 }}
                whileHover={{ scale: 1.04 }}
                onClick={() => setPhase('card')}
                autoFocus
              >
                <Sparkles className="h-5 w-5" /> {g('{اكشف|اكشفي} كارت قرارك')}
              </motion.button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="card" className="flex h-full items-center justify-center gap-14 px-10 pb-6">
            <motion.div
              initial={{ rotateY: 90, scale: 0.7, opacity: 0 }}
              animate={{ rotateY: 0, scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 60, damping: 13, delay: 0.2 }}
              style={{ perspective: 1200 }}
            >
              <div style={{ width: CARD_W * scale, height: CARD_H * scale }}>
                <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }} className="ltr">
                  <div className="shadow-[0_30px_120px_-20px_rgba(214,182,111,0.45)]" style={{ borderRadius: 28 }}>
                    <ResolutionCard ref={cardRef} name={participant.name} photo={participant.photo} resolution={result.resolution} />
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              className="max-w-sm"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1 }}
            >
              <h2 className="font-display text-4xl text-gold-soft">ده قرارك لـ 2027 ✨</h2>
              <p className="mt-4 leading-loose text-cream/85">
                {g('{احتفظ بيه، وارجعله كل شوية. لما تدخل|احتفظي بيه، وارجعيله كل شوية. لما تدخلي}')} 2027 هيطلع على الشاشة الكبيرة 🎉 أما اللي لاحظناه عنك فمش هيطلع على الشاشة.
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <button
                  onClick={() => void exportCard()}
                  disabled={saving}
                  className="btn-gold flex items-center justify-center gap-2 rounded-full px-8 py-3.5 text-lg font-bold"
                >
                  {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
                  {g('{احفظ|احفظي}')} الكارت صورة
                </button>
                {savedTo && <div className="text-center text-xs text-mist">اتحفظ ✔</div>}
                <button onClick={() => setPhase('reflection')} className="rounded-full border border-white/15 px-8 py-3 text-mist hover:text-cream">
                  {g('{ارجع|ارجعي}')} لحكايتي
                </button>
                <button onClick={() => setPhase('passport')} className="flex items-center justify-center gap-2 rounded-full border border-gold/60 px-8 py-3.5 text-lg font-bold text-gold-soft hover:bg-gold/10">
                  <Check className="h-5 w-5" /> {g('خلصت، {ادخل|ادخلي}')} 2027
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  )
}
