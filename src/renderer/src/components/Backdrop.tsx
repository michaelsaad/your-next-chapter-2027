import { useMemo } from 'react'
import { motion } from 'framer-motion'

/** Cinematic navy background: deep gradient, soft gold glows and twinkling stars. */
export function Backdrop({ glow = true }: { glow?: boolean }): React.JSX.Element {
  const stars = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        top: Math.random() * 100,
        size: Math.random() < 0.85 ? 1 : 2,
        delay: Math.random() * 5,
        dur: 2.5 + Math.random() * 4
      })),
    []
  )
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(1200px 700px at 50% 115%, #1d2c4a 0%, rgba(18,29,48,0.6) 45%, transparent 70%), radial-gradient(900px 600px at 50% -20%, #16233b 0%, transparent 65%), linear-gradient(180deg, #0b1220 0%, #0d1526 60%, #0b1220 100%)'
        }}
      />
      {glow && (
        <>
          <motion.div
            className="absolute left-1/2 top-[46%] h-[60vh] w-[60vh] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(214,182,111,0.20), transparent 65%)' }}
            animate={{ scale: [1, 1.12, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div
            className="absolute -bottom-40 -left-40 h-[50vh] w-[50vh] rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(240,138,166,0.08), transparent 70%)' }}
          />
          <div
            className="absolute -right-40 -top-40 h-[55vh] w-[55vh] rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(139,184,255,0.08), transparent 70%)' }}
          />
        </>
      )}
      {stars.map((s) => (
        <motion.span
          key={s.id}
          className="absolute rounded-full bg-white"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size }}
          animate={{ opacity: [0.15, 0.9, 0.15] }}
          transition={{ duration: s.dur, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
      {/* film grain */}
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")"
        }}
      />
    </div>
  )
}
