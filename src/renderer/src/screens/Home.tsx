import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Lock, MonitorPlay, Sparkles } from 'lucide-react'
import { Backdrop } from '@/components/Backdrop'
import { BrandBar } from '@/components/Brand'
import { BRAND } from '@shared/brand'
import { StaffGate } from '@/components/StaffGate'
import { WallControl } from '@/components/WallControl'
import { Fireworks, type FireworksHandle } from '@/components/Fireworks'
import { useApp } from '@/store/app'

const NEW_YEAR = new Date(2027, 0, 1, 0, 0, 0)

function useCountdown(): { days: number; hours: number; minutes: number; seconds: number; done: boolean } {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const diff = Math.max(0, NEW_YEAR.getTime() - now)
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor(diff / 3600000) % 24,
    minutes: Math.floor(diff / 60000) % 60,
    seconds: Math.floor(diff / 1000) % 60,
    done: diff === 0
  }
}

const DIGITS = ['2', '0', '2', '7']

export function Home(): React.JSX.Element {
  const go = useApp((s) => s.go)
  const fw = useRef<FireworksHandle>(null)
  const cd = useCountdown()
  const [gate, setGate] = useState<'admin' | 'wall' | null>(null)
  const [wallControl, setWallControl] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => fw.current?.celebrate(6), 900)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className="relative flex h-full flex-col items-center overflow-hidden">
      {gate && (
        <StaffGate
          onPass={() => {
            if (gate === 'admin') return go('admin')
            setGate(null)
            setWallControl(true)
          }}
          onClose={() => setGate(null)}
        />
      )}
      {wallControl && <WallControl onClose={() => setWallControl(false)} />}
      <Backdrop />
      <Fireworks ref={fw} rate={0.9} />

      <motion.header
        className="relative z-10 shrink-0 pt-[clamp(0.75rem,3.5vh,2rem)]"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9 }}
      >
        <BrandBar />
      </motion.header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center text-center">
        <motion.div
          className="font-en mb-2 text-sm uppercase tracking-[0.55em] text-gold/80"
          initial={{ opacity: 0, letterSpacing: '1.2em' }}
          animate={{ opacity: 1, letterSpacing: '0.55em' }}
          transition={{ duration: 1.6, delay: 0.3 }}
        >
          Happy New Year
        </motion.div>

        <div className="ltr flex items-end gap-1" onClick={() => fw.current?.celebrate(5)}>
          {DIGITS.map((d, i) => (
            <motion.span
              key={i}
              className="font-serif text-foil select-none text-[clamp(5rem,min(19vw,28vh),17rem)] font-bold leading-[0.95] drop-shadow-[0_0_40px_rgba(214,182,111,0.35)]"
              initial={{ opacity: 0, y: 80, rotateX: 90 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ delay: 0.5 + i * 0.15, type: 'spring', stiffness: 90, damping: 12 }}
            >
              {d}
            </motion.span>
          ))}
        </div>

        <motion.div
          className="mt-2 flex items-center gap-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.4, duration: 1 }}
        >
          <span className="h-px w-20 bg-gradient-to-l from-gold to-transparent" />
          <h1 className="font-en ltr text-[clamp(1.1rem,2.4vw,2rem)] font-light uppercase tracking-[0.4em] text-cream">
            Your Next Chapter
          </h1>
          <span className="h-px w-20 bg-gradient-to-r from-gold to-transparent" />
        </motion.div>

        <motion.p
          className="font-display mt-[clamp(0.25rem,2vh,1.25rem)] text-[clamp(1.6rem,min(4vw,6vh),3.2rem)] text-gold-soft"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.8, duration: 0.9 }}
        >
          حكايتك لسه مكملة...
        </motion.p>
        <motion.p
          className="font-en ltr mt-2 text-sm italic text-mist"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2.2, duration: 1 }}
        >
          Listen to yourself. Understand your journey. Choose your next step.
        </motion.p>

        <motion.button
          className="btn-gold mt-[clamp(0.75rem,3.5vh,2.5rem)] flex items-center gap-3 rounded-full px-12 py-4 text-xl font-bold"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 2.5, type: 'spring' }}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => go('participant')}
          autoFocus
        >
          <Sparkles className="h-5 w-5" />
          ابدأ رحلتك
        </motion.button>

        {!cd.done && (
          <motion.div
            className="glass ltr mt-[clamp(0.5rem,3vh,2rem)] flex items-center gap-5 rounded-2xl px-6 py-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 3 }}
          >
            {[
              [cd.days, 'يوم'],
              [cd.hours, 'ساعة'],
              [cd.minutes, 'دقيقة'],
              [cd.seconds, 'ثانية']
            ].map(([v, l]) => (
              <div key={l} className="min-w-14 text-center">
                <div className="font-en text-2xl font-semibold tabular-nums text-gold-soft">{String(v).padStart(2, '0')}</div>
                <div className="text-[11px] text-mist">{l}</div>
              </div>
            ))}
          </motion.div>
        )}
      </main>

      <footer className="relative z-10 flex w-full shrink-0 items-center justify-between px-8 pb-[clamp(0.5rem,2.5vh,1.5rem)] text-xs text-mist/70">
        <div className="flex gap-2">
          <button
            onClick={() => setGate('admin')}
            className="rounded-full p-2 opacity-40 transition hover:bg-white/5 hover:text-cream hover:opacity-100"
            title={`لل${BRAND.team}`}
            aria-label={`لوحة ال${BRAND.team}`}
          >
            <Lock className="h-4 w-4" />
          </button>
          <button
            onClick={() => setGate('wall')}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-white/5 hover:text-cream"
          >
            <MonitorPlay className="h-4 w-4" /> شاشة العرض
          </button>
        </div>
        <div className="font-en ltr tracking-widest">{BRAND.footer}</div>
      </footer>
    </div>
  )
}
