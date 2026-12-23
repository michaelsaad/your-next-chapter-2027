import { AnimatePresence, motion } from 'framer-motion'
import { Maximize2, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { WallCard } from '@shared/api'
import { Backdrop } from '@/components/Backdrop'
import { BrandBar } from '@/components/Brand'
import { CARD_H, CARD_W, ResolutionCard } from '@/components/card/ResolutionCard'
import { Fireworks, type FireworksHandle } from '@/components/Fireworks'
import { PassportStamp } from '@/components/PassportStamp'
import { BRAND } from '@shared/brand'
import { api } from '@/lib/api'
import { useFitScale } from '@/lib/useFitScale'
import { useApp } from '@/store/app'

const SLIDE_MS = 9000

// A different entrance for each card keeps the wall alive.
const TRANSITIONS = [
  { initial: { opacity: 0, rotateY: -80, scale: 0.85 }, exit: { opacity: 0, rotateY: 80, scale: 0.85 } },
  { initial: { opacity: 0, y: 120, scale: 0.9 }, exit: { opacity: 0, y: -120, scale: 0.9 } },
  { initial: { opacity: 0, scale: 1.25, filter: 'blur(12px)' }, exit: { opacity: 0, scale: 0.8, filter: 'blur(12px)' } },
  { initial: { opacity: 0, x: -200, rotate: -6 }, exit: { opacity: 0, x: 200, rotate: 6 } }
]

/** Public projector mode: approved resolution cards only, never the private reflection. */
export function Wall({ standalone = false }: { standalone?: boolean }): React.JSX.Element {
  const { session, go } = useApp()
  const [cards, setCards] = useState<WallCard[]>([])
  const [index, setIndex] = useState(0)
  /** New arrivals get their permit stamped on the big screen before their card comes up. */
  const [arrivals, setArrivals] = useState<WallCard[]>([])
  const seen = useRef(new Set<number>())
  const loaded = useRef(false)
  const showing = useRef<number | null>(null)
  const fw = useRef<FireworksHandle>(null)
  const scale = useFitScale(CARD_H, 0.8, 1.25)
  const [full, setFull] = useState(true)
  const [moving, setMoving] = useState(false)

  // With one screen the wall opens as half of it: a button or a double click makes it cover everything.
  useEffect(() => {
    if (!standalone) return
    const size = (): void => setFull(Boolean(document.fullscreenElement) || (window.outerWidth >= screen.width && window.outerHeight >= screen.height))
    let t: number | undefined
    const move = (): void => {
      setMoving(true)
      clearTimeout(t)
      t = window.setTimeout(() => setMoving(false), 2500)
    }
    size()
    window.addEventListener('resize', size)
    window.addEventListener('mousemove', move)
    document.addEventListener('fullscreenchange', size)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', size)
      window.removeEventListener('mousemove', move)
      document.removeEventListener('fullscreenchange', size)
    }
  }, [standalone])
  const toggleFull = (): void => {
    if (!standalone) return
    void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)
  }

  const load = useCallback(async () => {
    if (!session) return
    if (showing.current !== session.id) {
      showing.current = session.id
      seen.current.clear()
      loaded.current = false
      setArrivals([])
      setIndex(0)
    }
    const list = await api.wall.cards(session.id).catch(() => [] as WallCard[])
    if (showing.current !== session.id) return
    setCards(list)
    const fresh = list.filter((c) => !seen.current.has(c.id))
    if (loaded.current && fresh.length) setArrivals((a) => [...a, ...fresh])
    loaded.current = true
    list.forEach((c) => seen.current.add(c.id))
  }, [session])

  useEffect(() => {
    void load()
    const off = api.onDataChanged(() => void load())
    const t = setInterval(() => void load(), 20000)
    return () => {
      off()
      clearInterval(t)
    }
  }, [load])

  useEffect(() => {
    if (cards.length < 2 || arrivals.length) return
    const t = setInterval(() => {
      setIndex((i) => (i + 1) % cards.length)
      if (Math.random() < 0.5) fw.current?.celebrate(3)
    }, SLIDE_MS)
    return () => clearInterval(t)
  }, [cards.length, arrivals.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowLeft') setIndex((i) => (cards.length ? (i + 1) % cards.length : 0))
      if (e.key === 'ArrowRight') setIndex((i) => (cards.length ? (i - 1 + cards.length) % cards.length : 0))
      if (e.key === ' ') fw.current?.celebrate(6)
      if (e.key === 'Escape' && !standalone) go('home')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cards.length, go, standalone])

  const arrival = arrivals[0]
  const admitted = (): void => {
    const at = cards.findIndex((c) => c.id === arrival?.id)
    if (at >= 0) setIndex(at)
    setArrivals((a) => a.slice(1))
    fw.current?.celebrate(8)
  }

  const card = cards.length ? cards[index % cards.length] : null
  const tr = TRANSITIONS[index % TRANSITIONS.length]

  return (
    <div className={`relative flex h-full select-none overflow-hidden ${standalone && full && !moving ? 'cursor-none' : ''}`} onDoubleClick={toggleFull}>
      <Backdrop />
      <Fireworks ref={fw} rate={0.35} />

      {!standalone && (
        <div className="absolute left-4 top-4 z-30 flex gap-2 opacity-30 transition hover:opacity-100">
          <button onClick={() => void api.wall.open()} className="rounded-full bg-white/10 p-2" title="افتح على الشاشة التانية">
            <Maximize2 className="h-4 w-4" />
          </button>
          <button onClick={() => go('home')} className="rounded-full bg-white/10 p-2" title="رجوع">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Drag the window from anywhere. The corner of the button is left out: Windows ignores a no-drag hole there. */}
      {standalone && !full && (
        <>
          <div className="absolute inset-x-0 bottom-0 top-20 z-20 [-webkit-app-region:drag]" />
          <div className="absolute left-60 right-0 top-0 z-20 h-20 [-webkit-app-region:drag]" />
        </>
      )}

      {standalone && !full && (
        <button onClick={toggleFull} onDoubleClick={(e) => e.stopPropagation()} className="absolute left-4 top-4 z-30 flex items-center gap-2 rounded-full border border-gold/40 bg-ink/80 px-5 py-2.5 text-base text-gold-soft transition hover:bg-gold/15">
          <Maximize2 className="h-5 w-5" />
          املا الشاشة
        </button>
      )}

      {arrival ? (
        <div className="relative z-10 h-full w-full">
          <PassportStamp key={arrival.id} person={arrival} onDone={admitted} />
        </div>
      ) : (
      <div className="relative z-10 flex h-full w-full items-center justify-center gap-[6vw] px-[5vw]">
        {/* side panel */}
        <div className="flex max-w-[34vw] flex-col items-start">
          <BrandBar />
          <div className="font-en ltr mt-10 text-sm uppercase tracking-[0.5em] text-gold/80">Your Next Chapter</div>
          <h1 className="font-display mt-3 text-[clamp(2.5rem,4.5vw,4.6rem)] leading-tight text-foil">قرارات 2027</h1>
          <p className="mt-4 text-[clamp(1rem,1.5vw,1.4rem)] leading-loose text-cream/80">{BRAND.wallLine}</p>
          {cards.length > 0 && (
            <div className="mt-10 flex items-end gap-3">
              <span className="font-serif text-6xl font-bold text-foil">{cards.length}</span>
              <span className="pb-2 text-mist">{cards.length === 1 ? 'قرار' : 'قرار لحد دلوقتي'}</span>
            </div>
          )}
          {cards.length > 1 && (
            <div className="mt-6 flex flex-wrap gap-1.5">
              {cards.map((c, i) => (
                <span
                  key={c.id}
                  className={`h-1.5 rounded-full transition-all ${i === index % cards.length ? 'w-8 bg-gold' : 'w-3 bg-white/20'}`}
                />
              ))}
            </div>
          )}
        </div>

        {/* card stage */}
        <div style={{ width: CARD_W * scale, height: CARD_H * scale, perspective: 1600 }} className="relative">
          <AnimatePresence mode="wait">
            {card ? (
              <motion.div
                key={`${card.id}-${index}`}
                className="absolute left-0 top-0"
                style={{ width: CARD_W * scale, height: CARD_H * scale }}
                initial={tr.initial}
                animate={{ opacity: 1, x: 0, y: 0, rotate: 0, rotateY: 0, scale: 1, filter: 'blur(0px)' }}
                exit={tr.exit}
                transition={{ type: 'spring', stiffness: 55, damping: 14 }}
              >
                <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }} className="ltr">
                  <div className="shadow-[0_40px_140px_-30px_rgba(214,182,111,0.5)]" style={{ borderRadius: 28 }}>
                    <ResolutionCard name={card.name} photo={card.photo} resolution={card.resolution} />
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                className="glass flex h-full w-full flex-col items-center justify-center rounded-[28px] p-10 text-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <div className="font-serif text-8xl font-bold text-foil">2027</div>
                <p className="mt-6 text-xl leading-loose text-cream/85">لسه مفيش قرارات اتعرضت...</p>
                <p className="text-mist">أول ما حد يخلّص رحلته، الكارت بتاعه هيظهر هنا على طول</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      )}
    </div>
  )
}
