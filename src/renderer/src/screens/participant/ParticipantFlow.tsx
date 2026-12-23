import { AnimatePresence, motion } from 'framer-motion'
import { Home as HomeIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Backdrop } from '@/components/Backdrop'
import { BrandBar } from '@/components/Brand'
import { api } from '@/lib/api'
import { useApp } from '@/store/app'
import { useSurvey } from '@/store/survey'
import { Register } from './Register'
import { Intro } from './Intro'
import { QuestionStep } from './QuestionStep'
import { Processing } from './Processing'
import { ResultView } from './ResultView'

export function ParticipantFlow(): React.JSX.Element {
  const { step, reset, result } = useSurvey()
  const { go, setParticipant } = useApp()

  useEffect(() => {
    reset()
    setParticipant(null)
  }, [reset, setParticipant])

  // Someone who walks away from their open card without pressing anything still gets on the big screen.
  const resultId = result?.id
  useEffect(() => {
    if (resultId === undefined) return
    const t = setTimeout(() => void api.wall.admit(resultId), 4 * 60_000)
    return () => clearTimeout(t)
  }, [resultId])

  const exit = (): void => {
    if (step === 'question' && !confirm('تخرج دلوقتي؟ الإجابات اللي خلصت محفوظة، ولو رجعت هتكمّل من مكانك.')) return
    const left = useSurvey.getState().result
    if (left) void api.wall.admit(left.id)
    reset()
    setParticipant(null)
    go('home')
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <Backdrop glow={step !== 'question'} />
      <header className="relative z-20 flex items-center justify-between px-8 pt-5">
        <button
          onClick={exit}
          className="flex items-center gap-2 rounded-full px-3 py-2 text-sm text-mist transition hover:bg-white/5 hover:text-cream"
          aria-label="الرجوع للبداية"
        >
          <HomeIcon className="h-4 w-4" /> البداية
        </button>
        <BrandBar compact />
        <div className="w-24" />
      </header>
      <div className="relative z-10 flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            className="h-full"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {step === 'register' && <Register />}
            {step === 'intro' && <Intro />}
            {step === 'question' && <QuestionStep />}
            {step === 'processing' && <Processing />}
            {step === 'result' && <ResultView onDone={exit} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
