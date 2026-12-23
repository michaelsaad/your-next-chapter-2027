import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { genderize } from '@shared/ai/arabic'
import { useApp } from '@/store/app'
import { useSurvey } from '@/store/survey'

const MIN_MS = 5200
const NODES = [
  { x: 120, y: 90, label: 'نظرة لورا' },
  { x: 380, y: 70, label: 'اكتشف نفسك' },
  { x: 410, y: 270, label: 'اللي هيتغيّر' },
  { x: 140, y: 290, label: 'الفصل الجاي' }
]
const PHRASES = ['بنسمع إجاباتك...', 'بندور على اللي بيتكرر في كلامك...', 'بنربط اللي فات باللي جاي...', 'بنكتب كارت قرارك...']

export function Processing(): React.JSX.Element {
  const { participant, session } = useApp()
  const { setStep, setResult } = useSurvey()
  const g = (s: string): string => genderize(s, participant?.gender === 'f')
  const [phrase, setPhrase] = useState(0)
  const [failed, setFailed] = useState(false)
  const started = useRef(false)
  const alive = useRef(false)

  const run = async (): Promise<void> => {
    if (!participant || !session) return
    setFailed(false)
    const t0 = Date.now()
    try {
      const result = await api.ai.analyze(participant.id, session.id)
      await new Promise((r) => setTimeout(r, Math.max(0, MIN_MS - (Date.now() - t0))))
      // They left while we were writing: someone else may be sitting here now, and this reading is private.
      if (!alive.current || useSurvey.getState().step !== 'processing' || useApp.getState().participant?.id !== participant.id) return
      setResult(result)
      setStep('result')
    } catch {
      if (alive.current) setFailed(true)
    }
  }

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (started.current) return
    started.current = true
    void run()
  }) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setInterval(() => setPhrase((p) => (p + 1) % PHRASES.length), 2800)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="flex h-full flex-col items-center justify-center">
      <svg viewBox="0 0 530 360" className="h-[42vh] w-auto overflow-visible">
        <defs>
          <linearGradient id="thread" x1="0" x2="1">
            <stop offset="0" stopColor="#a8833a" />
            <stop offset="0.5" stopColor="#fff6da" />
            <stop offset="1" stopColor="#d6b66f" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* the thread connecting the four answers */}
        <motion.path
          d={`M${NODES[0].x} ${NODES[0].y} C 250 -10, 300 40, ${NODES[1].x} ${NODES[1].y} S 520 200, ${NODES[2].x} ${NODES[2].y} S 260 380, ${NODES[3].x} ${NODES[3].y} S 60 160, 265 180`}
          fill="none"
          stroke="url(#thread)"
          strokeWidth="2.5"
          filter="url(#glow)"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: [0, 1, 1], opacity: [1, 1, 0.5] }}
          transition={{ duration: 4.2, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.6 }}
        />
        {NODES.map((n, i) => (
          <g key={n.label}>
            <motion.circle
              cx={n.x}
              cy={n.y}
              r="9"
              fill="#d6b66f"
              filter="url(#glow)"
              initial={{ scale: 0 }}
              animate={{ scale: [0, 1.3, 1] }}
              transition={{ delay: 0.3 + i * 0.5, duration: 0.6 }}
            />
            <motion.circle
              cx={n.x}
              cy={n.y}
              r="9"
              fill="none"
              stroke="#d6b66f"
              animate={{ r: [9, 28], opacity: [0.7, 0] }}
              transition={{ delay: 0.5 + i * 0.5, duration: 1.8, repeat: Infinity }}
            />
            <motion.text
              x={n.x}
              y={n.y + 34}
              textAnchor="middle"
              fill="#9aa6bd"
              fontSize="15"
              fontFamily="Cairo"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 + i * 0.5 }}
            >
              {n.label}
            </motion.text>
          </g>
        ))}
        <motion.circle
          cx="265"
          cy="180"
          r="16"
          fill="#fff6da"
          filter="url(#glow)"
          animate={{ scale: [0.8, 1.25, 0.8], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      </svg>

      <motion.h2
        className="font-display mt-6 text-[clamp(2.4rem,5vw,4rem)] text-foil"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        بنرتب حكايتك...
      </motion.h2>
      <p className="mt-3 text-xl text-cream/85">بنحاول نلاقي الخيط اللي بيربط إجاباتك ببعض.</p>
      {!failed ? (
        <motion.p key={phrase} className="mt-6 text-sm text-gold/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {PHRASES[phrase]}
        </motion.p>
      ) : (
        <div className="mt-6 text-center">
          <p className="text-rose">حصلت مشكلة صغيرة وإحنا بنرتب حكايتك. إجاباتك محفوظة، {g('{متقلقش|متقلقيش}')}.</p>
          <button onClick={() => void run()} className="btn-gold mt-4 rounded-full px-8 py-3 font-bold">
            {g('{جرّب|جرّبي} تاني')}
          </button>
        </div>
      )}
    </div>
  )
}
