import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronLeft, ChevronRight, Keyboard, Loader2, Mic, RotateCcw, SkipForward, Square, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Settings } from '@shared/api'
import { genderize } from '@shared/ai/arabic'
import { STAGES, questionsFor } from '@shared/questions'
import { Waveform } from '@/components/Waveform'
import { BRAND } from '@shared/brand'
import { api } from '@/lib/api'
import { AudioRecorder, MIC_MESSAGES, MicError, formatTime } from '@/lib/recorder'
import { toWav, wavFrom } from '@/lib/wav'
import { useApp } from '@/store/app'
import { useSurvey } from '@/store/survey'

const MAX_SECONDS = 180
/** Whisper hears 30 s at a time, so the live text starts a new piece before that. */
const LIVE_PIECE = 24

export function QuestionStep(): React.JSX.Element {
  const { participant, session } = useApp()
  const { set, index, answers, patch, setIndex, setStep } = useSurvey()
  const female = participant?.gender === 'f'
  const g = (s: string): string => genderize(s, female)
  const questions = questionsFor(set, female)
  const q = questions[index]
  const draft = answers[q.id]

  const [settings, setSettings] = useState<Settings | null>(null)
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [live, setLive] = useState('')
  const [typing, setTyping] = useState(draft.mode === 'typed')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmSkip, setConfirmSkip] = useState(false)
  const rec = useRef(new AudioRecorder())
  const levels = useCallback((n: number) => rec.current.levels(n), [])

  useEffect(() => {
    api.settings.get().then(setSettings)
  }, [])

  useEffect(() => {
    // keep the participant's chosen input mode when moving to an unanswered question
    if (answers[q.id].mode !== 'none') setTyping(answers[q.id].mode === 'typed')
    setError('')
  }, [q.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // stop the mic if the participant leaves mid-recording
  useEffect(() => () => rec.current.cleanup(), [])

  /** Writes the recording out as text the person can fix. Their answer is this text. */
  const transcribe = useCallback(
    async (blob: Blob, blobUrl: string) => {
      const mine = (): boolean => useSurvey.getState().answers[q.id].blobUrl === blobUrl
      patch(q.id, { speech: 'working', text: '' })
      try {
        const r = await api.survey.transcribe(await toWav(blob))
        if (!mine()) return
        patch(q.id, r.ok ? { speech: undefined, text: r.text } : { speech: r.reason ?? 'unavailable' })
        if (r.ok) void api.survey.prepare(r.text).catch(() => undefined)
      } catch {
        if (mine()) patch(q.id, { speech: 'unavailable' })
      }
    },
    [patch, q.id]
  )

  const stop = useCallback(async () => {
    if (!rec.current.recording) return
    try {
      const { blob, seconds } = await rec.current.stop()
      const blobUrl = URL.createObjectURL(blob)
      patch(q.id, { mode: 'recorded', blob, blobUrl, seconds, saved: false })
      void transcribe(blob, blobUrl)
    } catch (e) {
      setError(MIC_MESSAGES[e instanceof MicError ? e.code : 'unknown'])
    } finally {
      setRecording(false)
    }
  }, [patch, q.id, transcribe])

  useEffect(() => {
    if (!recording) return
    const t = setInterval(() => {
      const s = rec.current.elapsed()
      setElapsed(s)
      if (s >= MAX_SECONDS) void stop()
    }, 200)
    return () => clearInterval(t)
  }, [recording, stop])

  // Words appear while the person talks. The full recording is read again at the end, so this is only a preview.
  useEffect(() => {
    if (!recording) return
    let on = true
    const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
    void (async () => {
      let done = ''
      let from = 0
      await wait(2500)
      while (on && rec.current.recording) {
        const t = performance.now()
        try {
          const wav = await toWav(rec.current.soFar())
          const seconds = (wav.byteLength - 44) / 32_000
          const r = await api.survey.transcribe(wavFrom(wav, from))
          if (!on || r.reason === 'unavailable') return
          if (r.ok) setLive(`${done} ${r.text}`.trim())
          if (seconds - from > LIVE_PIECE) {
            done = `${done} ${r.text}`.trim()
            from = seconds
          }
        } catch {
          // the recording may be too short to read yet
        }
        // A computer without a graphics card cannot keep up; the text then comes after the recording.
        if (performance.now() - t > 5000) return
        await wait(500)
      }
    })()
    return () => {
      on = false
    }
  }, [recording])

  const start = async (): Promise<void> => {
    setError('')
    setTyping(false)
    try {
      await rec.current.start(settings?.micDeviceId || undefined)
      setElapsed(0)
      setLive('')
      setRecording(true)
    } catch (e) {
      setError(MIC_MESSAGES[e instanceof MicError ? e.code : 'unknown'])
    }
  }

  const removeRecording = (): void => {
    patch(q.id, { mode: 'none', blob: undefined, blobUrl: undefined, seconds: 0, text: '', speech: undefined, saved: false })
  }

  // A recording with no text would give a generic card, so text is always needed.
  const hasAnswer = draft.mode === 'kept' || ((draft.mode === 'recorded' || draft.mode === 'typed') && draft.speech !== 'working' && draft.text.trim().length > 0)

  const save = async (skipped: boolean): Promise<void> => {
    if (!participant || !session) return
    setSaving(true)
    setError('')
    try {
      // An answer kept from before they left is already saved.
      if (skipped || draft.mode !== 'kept') await api.survey.saveAnswer({
        participantId: participant.id,
        sessionId: session.id,
        questionId: q.id,
        skipped,
        audio: !skipped && draft.mode === 'recorded' && draft.blob ? await draft.blob.arrayBuffer() : undefined,
        mimeType: draft.blob?.type,
        transcript: skipped ? '' : draft.text.trim()
      })
      // They may have left while this was saving; the next person's screen must not move.
      if (useApp.getState().participant?.id !== participant.id || useSurvey.getState().step !== 'question') return
      patch(q.id, skipped ? { mode: 'skipped', saved: true } : { saved: true })
      if (index < questions.length - 1) setIndex(index + 1)
      else setStep('processing')
    } catch {
      setError(g(`مقدرناش نحفظ الإجابة دي. {جرب|جربي} تاني، ولو فضلت {كلم|كلمي} حد من ال${BRAND.team}.`))
    } finally {
      setSaving(false)
    }
  }

  // keyboard: Space = record/stop, Enter = continue (when not typing in a field)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // The «skip?» window is open: its own buttons take the keys, nothing behind it moves.
      if (confirmSkip) {
        if (e.key === 'Escape') setConfirmSkip(false)
        return
      }
      const tag = (e.target as HTMLElement).tagName
      if (e.repeat) return
      if (tag === 'TEXTAREA' || tag === 'INPUT' || saving) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (recording) void stop()
        else if (draft.mode !== 'recorded' && draft.mode !== 'kept') void start()
      } else if (e.key === 'Enter' && tag !== 'BUTTON' && hasAnswer && !recording) {
        void save(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="flex h-full flex-col px-10 pb-8 pt-4">
      {/* progress */}
      <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
        {questions.map((qq, i) => (
          <div key={qq.id} className="flex flex-1 flex-col gap-1.5">
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-l from-gold-soft to-gold"
                initial={false}
                animate={{ width: i < index ? '100%' : i === index ? '50%' : '0%' }}
                transition={{ duration: 0.6 }}
              />
            </div>
            <span className={`text-[11px] ${i === index ? 'text-gold' : 'text-mist/60'}`}>{STAGES[qq.id]}</span>
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={q.id}
          className="mx-auto mt-5 flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center overflow-y-auto text-center [scrollbar-width:none]"
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 40 }}
          transition={{ duration: 0.45 }}
        >
          <div className="flex items-center gap-3 text-lg font-bold text-gold">
            <span className="text-3xl">{q.emoji}</span> السؤال {q.number} من 4
          </div>

          <h2 className="mt-4 text-[clamp(1.6rem,3vw,2.5rem)] font-bold leading-[1.6] text-cream">{q.question}</h2>
          <p className="mt-3 max-w-3xl text-[clamp(1rem,1.6vw,1.3rem)] leading-relaxed text-mist">{q.prompt}</p>

          {/* recorder */}
          <div className="mt-auto flex w-full flex-col items-center pt-4">
            {!typing && draft.mode === 'kept' && (
              <div className="glass flex w-full max-w-xl flex-col items-center gap-4 rounded-3xl p-7">
                <div className="flex items-center gap-2 text-lg font-bold text-gold-soft">
                  <Check className="h-5 w-5" /> إجابتك على السؤال ده محفوظة
                </div>
                <button onClick={removeRecording} className="flex items-center gap-1.5 rounded-full border border-white/15 px-5 py-2 text-sm text-mist hover:text-cream">
                  <RotateCcw className="h-4 w-4" /> {g('{جاوب|جاوبي} من جديد')}
                </button>
              </div>
            )}
            {!typing && draft.mode !== 'recorded' && draft.mode !== 'kept' && (
              <>
                <div className={`relative flex items-center justify-center ${recording ? 'h-24 w-24' : 'h-40 w-40'}`}>
                  {recording &&
                    [0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="absolute inset-0 rounded-full border-2 border-gold/60"
                        initial={{ scale: 0.7, opacity: 0.8 }}
                        animate={{ scale: 1.35, opacity: 0 }}
                        transition={{ duration: 2.1, repeat: Infinity, delay: i * 0.7, ease: 'easeOut' }}
                      />
                    ))}
                  <motion.button
                    onClick={() => (recording ? void stop() : void start())}
                    className={`relative z-10 flex items-center justify-center rounded-full ${
                      recording ? 'h-20 w-20 bg-rose text-white shadow-[0_0_60px_rgba(240,138,166,0.55)]' : 'btn-gold h-32 w-32'
                    }`}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.94 }}
                    animate={recording ? { scale: [1, 1.04, 1] } : { scale: 1 }}
                    transition={recording ? { duration: 1.2, repeat: Infinity } : undefined}
                    aria-label={recording ? 'إيقاف التسجيل' : 'ابدأ التسجيل'}
                  >
                    {recording ? <Square className="h-7 w-7 fill-current" /> : <Mic className="h-14 w-14" />}
                  </motion.button>
                </div>
                {recording ? (
                  <>
                    <div className="mt-1 flex items-center gap-3 text-sm text-mist">
                      <span className="font-en text-lg tabular-nums text-cream">{formatTime(elapsed)}</span> {g('بنسمعك... {اضغط تاني لما تخلص|اضغطي تاني لما تخلصي}')}
                    </div>
                    <Waveform active levels={levels} className="mt-2 h-8 w-full max-w-md" />
                    <div className="glass mt-2 flex h-24 w-full max-w-2xl flex-col justify-end overflow-hidden rounded-3xl px-6 py-3 text-lg leading-[1.8] text-cream" aria-live="polite">
                      <p dir="auto">{live || <span className="text-mist/60">{g('كلامك هيظهر هنا {وإنت بتتكلم|وإنتي بتتكلمي}...')}</span>}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mt-2 text-sm text-mist">{g('{اضغط|اضغطي} على المايك (أو زرار المسافة) {واتكلم|واتكلمي}')}</div>
                    <Waveform active={false} levels={levels} className="mt-4 h-16 w-full max-w-lg" />
                  </>
                )}
              </>
            )}

            {!typing && draft.mode === 'recorded' && draft.blobUrl && (
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="glass w-full max-w-2xl rounded-3xl p-5">
                <div className="flex items-center justify-between gap-4">
                  <button
                    onClick={() => {
                      removeRecording()
                      void start()
                    }}
                    title={g('{سجّل|سجّلي} تاني')}
                    className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-mist hover:bg-white/5 hover:text-cream"
                  >
                    <RotateCcw className="h-4 w-4" /> {g('{سجّل|سجّلي} تاني')}
                  </button>
                  <button onClick={removeRecording} title={g('{امسح|امسحي}')} className="rounded-full p-2 text-mist hover:bg-white/5 hover:text-rose">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {draft.speech === 'working' ? (
                  <div className="mt-3 flex h-40 items-center justify-center gap-3 rounded-2xl border border-gold/20 bg-ink/50 text-mist">
                    <Loader2 className="h-5 w-5 shrink-0 animate-spin text-gold" /> {live || 'بنكتب اللي قلته...'}
                  </div>
                ) : (
                  <>
                    <div className={`mb-1.5 mt-3 text-right text-sm ${draft.speech ? 'text-amber-300' : 'text-mist'}`}>
                      {draft.speech === 'silent'
                        ? g('مسمعناش كلام واضح. {سجّل|سجّلي} تاني، أو {اكتب|اكتبي} إجابتك هنا.')
                        : draft.speech === 'unavailable'
                          ? g('صوتك اتسجّل، بس مش قادرين نكتبه دلوقتي. {اكتبلنا قلت|اكتبيلنا قلتي} إيه.')
                          : g('ده اللي سمعناه. لو فيه كلمة غلط، {عدّلها|عدّليها} براحتك.')}
                    </div>
                    <textarea
                      dir="auto"
                      value={draft.text}
                      onChange={(e) => patch(q.id, { text: e.target.value, saved: false })}
                      placeholder={g('{اكتب|اكتبي} هنا...')}
                      className="h-40 w-full resize-none rounded-2xl border border-gold/20 bg-ink/50 p-4 text-right text-base leading-loose text-cream outline-none placeholder:text-mist/50 focus:border-gold/60"
                    />
                  </>
                )}
              </motion.div>
            )}

            {typing && (
              <motion.textarea
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                autoFocus
                value={draft.text}
                onChange={(e) => patch(q.id, { mode: 'typed', text: e.target.value, saved: false })}
                placeholder={g('{اكتب|اكتبي} إجابتك هنا براحتك...')}
                className="h-44 w-full max-w-2xl resize-none rounded-3xl border border-gold/20 bg-ink/60 p-5 text-lg leading-loose text-cream outline-none placeholder:text-mist/50 focus:border-gold/60"
              />
            )}

            {settings?.allowTyping && !recording && draft.mode !== 'kept' && (
              <button
                onClick={() => {
                  if (typing) {
                    setTyping(false)
                    if (draft.mode === 'typed') patch(q.id, { mode: 'none' })
                  } else {
                    setTyping(true)
                    if (draft.mode !== 'recorded') patch(q.id, { mode: 'typed' })
                  }
                }}
                className="mt-3 flex items-center gap-1.5 text-xs text-mist/70 hover:text-gold"
              >
                <Keyboard className="h-4 w-4" />
                {typing ? 'لا، هسجل بصوتي' : g('{تحب تكتب بدل ما تسجل|تحبي تكتبي بدل ما تسجلي}؟')}
              </button>
            )}

            {error && <div className="mt-4 max-w-xl rounded-2xl bg-rose/10 px-5 py-3 text-sm leading-relaxed text-rose">{error}</div>}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* navigation */}
      <div className="mx-auto mt-4 flex w-full max-w-4xl shrink-0 items-center justify-between">
        <button
          onClick={() => index > 0 && setIndex(index - 1)}
          disabled={index === 0 || recording || saving}
          className="flex items-center gap-1 rounded-full px-4 py-2 text-mist transition hover:text-cream disabled:opacity-0"
        >
          <ChevronRight className="h-5 w-5" /> السؤال اللي فات
        </button>

        <div className="flex items-center gap-3">
          {!recording && (
            <button onClick={() => setConfirmSkip(true)} disabled={saving} className="flex items-center gap-1.5 rounded-full px-4 py-2 text-sm text-mist hover:text-cream">
              <SkipForward className="h-4 w-4" /> {'عدّي السؤال'}
            </button>
          )}
          <motion.button
            onClick={() => void save(false)}
            disabled={!hasAnswer || recording || saving}
            className="btn-gold flex items-center gap-2 rounded-full px-9 py-3.5 text-lg font-bold disabled:cursor-not-allowed disabled:opacity-40"
            whileHover={hasAnswer ? { scale: 1.03 } : undefined}
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
            {saving ? 'بنحفظ...' : index === questions.length - 1 ? 'خلصت' : g('{كمّل|كمّلي}')}
            {!saving && <ChevronLeft className="h-5 w-5" />}
          </motion.button>
        </div>
      </div>

      <AnimatePresence>
        {confirmSkip && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 backdrop-blur"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmSkip(false)}
          >
            <motion.div
              className="glass max-w-md rounded-3xl p-8 text-center"
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-xl font-bold text-cream">{g('{تحب|تحبي} تعدّي السؤال ده؟')}</div>
              <p className="mt-3 leading-relaxed text-mist">{g('عادي خالص، بس كل ما {تجاوب|تجاوبي} أكتر، النتيجة بتطلع أقرب ليك. لو {عدّيته|عدّيتيه} ممكن تطلع أقل دقة.')}</p>
              <div className="mt-6 flex justify-center gap-3">
                <button onClick={() => setConfirmSkip(false)} className="btn-gold rounded-full px-6 py-2.5 font-bold" autoFocus>
                  هجاوب
                </button>
                <button
                  onClick={() => {
                    setConfirmSkip(false)
                    void save(true)
                  }}
                  className="rounded-full border border-white/15 px-6 py-2.5 text-mist hover:text-cream"
                >
                  عدّي
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
