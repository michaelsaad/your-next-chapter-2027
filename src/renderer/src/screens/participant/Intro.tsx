import { motion } from 'framer-motion'
import { Mic, Sparkles } from 'lucide-react'
import { genderize } from '@shared/ai/arabic'
import { BRAND } from '@shared/brand'
import { useApp } from '@/store/app'
import { useSurvey } from '@/store/survey'

const LINES = ['كل واحد فينا عنده حكاية، وتجارب، وحاجات نفسه يغيرها.', '{خد لحظة مع نفسك، جاوب بصراحة، واكتشف|خدي لحظة مع نفسك، جاوبي بصراحة، واكتشفي} خطوتك الجاية.']

export function Intro(): React.JSX.Element {
  const participant = useApp((s) => s.participant)
  const { setStep, setIndex } = useSurvey()
  const g = (s: string): string => genderize(s, participant?.gender === 'f')
  const first = participant?.name.split(' ')[0] ?? ''

  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <motion.div
        className="font-en ltr text-sm uppercase tracking-[0.5em] text-gold/80"
        initial={{ opacity: 0, letterSpacing: '1em' }}
        animate={{ opacity: 1, letterSpacing: '0.5em' }}
        transition={{ duration: 1.4 }}
      >
        Your Next Chapter
      </motion.div>
      <motion.h2
        className="font-display mt-4 text-[clamp(2.6rem,5.5vw,4.5rem)] text-foil"
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.3, duration: 0.9 }}
      >
        حكايتك لسه مكملة يا {first}...
      </motion.h2>

      <div className="mt-8 max-w-2xl space-y-3">
        {LINES.map((l, i) => (
          <motion.p
            key={l}
            className="text-[clamp(1.2rem,2vw,1.6rem)] leading-loose text-cream/90"
            initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ delay: 1 + i * 0.9, duration: 0.9 }}
          >
            {g(l)}
          </motion.p>
        ))}
      </div>

      <motion.div
        className="glass mt-10 flex items-center gap-4 rounded-2xl px-6 py-4 text-right text-mist"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.8 }}
      >
        <Mic className="h-6 w-6 shrink-0 text-gold" />
        <div className="text-sm leading-relaxed">
          {g('هنسألك 4 أسئلة. {اضغط على المايك واتكلم|اضغطي على المايك واتكلمي} براحتك، {وتقدر تعدّل|وتقدري تعدّلي} الكلام اللي اتكتب أو {تسجّل|تسجّلي} تاني.')}
          <br />
          اللي هيتعرض قدام الكل هو كارت القرار بس. إجاباتك بتتحفظ على الجهاز ده، وال{BRAND.team} المسؤولين يقدروا يشوفوها.
        </div>
      </motion.div>

      <motion.button
        className="btn-gold mt-10 flex items-center gap-3 rounded-full px-12 py-4 text-xl font-bold"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 3.2 }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => {
          setIndex(0)
          setStep('question')
        }}
        autoFocus
      >
        <Sparkles className="h-5 w-5" /> {g('{ابدأ|ابدئي} رحلتك')}
      </motion.button>
    </div>
  )
}
