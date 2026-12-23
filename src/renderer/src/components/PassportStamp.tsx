import { motion } from 'framer-motion'
import { UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { publicName } from '@shared/demoData'
import { BRAND } from '@shared/brand'
import { Logo } from '@/components/Brand'
import { api } from '@/lib/api'
import { useFitScale } from '@/lib/useFitScale'
import { useApp } from '@/store/app'

interface Person {
  id: number
  name: string
  photo?: string | null
}

type Phase = 'page' | 'down' | 'press' | 'up' | 'fly' | 'listed'
const PLAN: [Phase, number][] = [
  ['down', 1500],
  ['press', 2250],
  ['up', 2650],
  ['fly', 4600],
  ['listed', 5400]
]
const END_MS = 7900
const W = 720
const H = 470
const INK = '#1f7a4d'

/** A sleeve, a fist and a wooden stamp, seen from the front. The rubber is at the bottom centre. */
function Hand(): React.JSX.Element {
  return (
    <svg viewBox="0 0 300 520" className="h-full w-full drop-shadow-[0_24px_24px_rgba(0,0,0,0.35)]">
      <path d="M88 -10 H232 L222 178 H98 Z" fill="#1c3557" />
      <path d="M140 -10 H180 L172 178 H148 Z" fill="#274a78" opacity="0.6" />
      <rect x="92" y="168" width="136" height="34" rx="10" fill="#f5f1e8" />
      <circle cx="208" cy="185" r="5" fill="#d6b66f" />
      {/* handle, held in the fist */}
      <rect x="138" y="196" width="44" height="190" rx="20" fill="#8a5a2f" />
      <path d="M110 200 H210 C226 222 228 252 220 284 C214 306 196 316 160 316 C122 316 104 304 98 280 C90 248 94 222 110 200 Z" fill="#c98f63" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={101 + i * 2} y={224 + i * 23} width={104 - i * 5} height="24" rx="12" fill="#d9a276" stroke="#a96f47" strokeWidth="2.5" />
      ))}
      <path d="M212 214 C238 226 240 262 214 270 C196 276 176 262 172 250 C190 252 200 236 198 220 Z" fill="#d9a276" stroke="#a96f47" strokeWidth="2.5" />
      {/* base */}
      <path d="M136 380 H184 L204 432 H116 Z" fill="#a06a38" />
      <rect x="62" y="428" width="196" height="46" rx="10" fill="#8a5a2f" />
      <rect x="62" y="428" width="196" height="14" rx="7" fill="#b97f49" />
      <rect x="68" y="474" width="184" height="16" rx="3" fill={INK} />
    </svg>
  )
}

function Approved(): React.JSX.Element {
  return (
    <svg viewBox="0 0 320 130" className="h-full w-full">
      <g fill="none" stroke={INK}>
        <rect x="5" y="5" width="310" height="120" rx="14" strokeWidth="7" />
        <rect x="16" y="16" width="288" height="98" rx="8" strokeWidth="2" />
      </g>
      <text x="160" y="76" textAnchor="middle" fontFamily="Outfit" fontWeight="800" fontSize="46" letterSpacing="2" fill={INK} direction="ltr">
        APPROVED
      </text>
      <text x="160" y="103" textAnchor="middle" fontFamily="Outfit" fontWeight="600" fontSize="16" letterSpacing="5" fill={INK} direction="ltr">
        ENTRY · 01 JAN 2027
      </text>
    </svg>
  )
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element => (
  <div>
    <div className="text-[14px] font-semibold text-[#6d7f93]">{label}</div>
    <div className="text-[24px] font-extrabold leading-tight">{children}</div>
  </div>
)

function Page({ person, stamped }: { person: Person; stamped: boolean }): React.JSX.Element {
  const name = publicName(person.name)
  const number = `YNC2027${String(person.id).padStart(4, '0')}`
  return (
    <div dir="rtl" className="relative overflow-hidden rounded-[22px] font-ar text-[#1b2a3d]" style={{ width: W, height: H, background: 'linear-gradient(160deg, #f4f8fb, #dfeaf2)' }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" fill="none" stroke="#5b8db5" strokeWidth="0.8" opacity="0.22">
        {Array.from({ length: 26 }, (_, i) => (
          <path key={i} d={`M-20 ${80 + i * 15} ` + Array.from({ length: 40 }, (_, k) => `L${k * 20 - 20} ${(80 + i * 15 + Math.sin(k / 2 + i * 0.35) * 10).toFixed(1)}`).join(' ')} />
        ))}
      </svg>
      <div className="relative flex h-[74px] items-center justify-between bg-[#1c3557] px-6 text-white">
        <Logo which={1} className="h-11 w-11 bg-white p-px" />
        <div className="text-[27px] font-extrabold">تصريح دخول 2027</div>
        <Logo which={2} className="h-11 w-11 bg-white p-px" />
      </div>
      <div className="relative flex gap-7 px-8 pt-6">
        <div className="relative h-[220px] w-[180px] shrink-0 overflow-hidden rounded-lg border border-[#b9c6d3] bg-white shadow-md">
          {person.photo ? (
            <img src={person.photo} className="absolute bottom-0 left-1/2 h-[215px] w-[215px] max-w-none -translate-x-1/2 object-cover" alt="" />
          ) : (
            <UserRound className="absolute bottom-0 left-1/2 h-40 w-40 -translate-x-1/2 text-[#b9c6d3]" />
          )}
        </div>
        <div className="flex flex-1 flex-col gap-4 pt-1">
          <Field label="الاسم">
            <span style={{ fontSize: name.length > 18 ? 28 : 38 }}>{name}</span>
          </Field>
          <Field label="جهة الوصول">سنة 2027</Field>
          <Field label="مدة الإقامة">365 يوم</Field>
        </div>
      </div>
      <div className="ltr absolute inset-x-0 bottom-0 bg-white/70 px-8 py-4 text-left font-mono text-[19px] font-semibold leading-relaxed tracking-[0.1em] text-[#33465c]">
        <div className="truncate">{`P<${BRAND.permitCode}<<NEXT<CHAPTER`.padEnd(45, '<')}</div>
        <div className="truncate">{number}&lt;01JAN27&lt;31DEC27&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</div>
      </div>
      {stamped && (
        <div className="absolute bottom-[104px] left-9 h-[118px] w-[290px] -rotate-[9deg] mix-blend-multiply">
          <Approved />
        </div>
      )}
    </div>
  )
}

/**
 * The last beat: the person's entry page, a hand stamps it APPROVED, and it flies into the list of everyone who is in.
 * Plays on the laptop when someone finishes and on the big screen when they arrive.
 */
export function PassportStamp({ person, onDone }: { person: Person; onDone: () => void }): React.JSX.Element {
  const session = useApp((s) => s.session)
  const [phase, setPhase] = useState<Phase>('page')
  const [others, setOthers] = useState<Person[]>([])
  const [target, setTarget] = useState({ x: 0, y: 0 })
  const slot = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const scale = useFitScale(H, 0.56, 1.35)

  useEffect(() => {
    if (session) void api.wall.cards(session.id).then((c) => setOthers(c.filter((x) => x.id !== person.id).slice(-6).reverse())).catch(() => {})
  }, [session, person.id])

  useEffect(() => {
    const timers = PLAN.map(([p, at]) =>
      setTimeout(() => {
        const a = stage.current?.getBoundingClientRect()
        const b = slot.current?.getBoundingClientRect()
        if (p === 'fly' && a && b) setTarget({ x: b.x + b.width / 2 - (a.x + a.width / 2), y: b.y + b.height / 2 - (a.y + a.height / 2) })
        setPhase(p)
      }, at)
    )
    timers.push(setTimeout(() => done.current(), END_MS))
    return () => timers.forEach(clearTimeout)
  }, [])

  const stamped = phase !== 'page' && phase !== 'down'
  const touching = phase === 'down' || phase === 'press'
  const gone = phase === 'fly' || phase === 'listed'
  const row = (p: Person): React.JSX.Element => (
    <>
      <span className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-gold/40 bg-white/10">
        {p.photo ? <img src={p.photo} className="h-full w-full object-cover" alt="" /> : <UserRound className="m-2.5 h-7 w-7 text-mist" />}
      </span>
      <span className="min-w-0 flex-1 truncate text-xl font-bold text-cream">{publicName(p.name)}</span>
      <span className="font-en rounded border-2 px-1.5 text-xs font-bold" style={{ borderColor: '#4cc38a', color: '#4cc38a' }}>
        IN
      </span>
    </>
  )

  return (
    <div className="relative flex h-full items-center justify-center gap-[5vw] overflow-hidden px-[4vw]">
      <div ref={stage} className="relative z-10 shrink-0" style={{ width: W * scale, height: H * scale }}>
        <motion.div
          className="absolute inset-0"
          initial={{ y: 120, opacity: 0, rotate: -5 }}
          animate={
            gone
              ? { x: target.x, y: target.y, scale: 0.08, rotate: 8, opacity: phase === 'listed' ? 0 : 1 }
              : { x: 0, y: phase === 'press' ? [0, 9, 0] : 0, opacity: 1, scale: phase === 'press' ? [1, 0.98, 1] : 1, rotate: -2 }
          }
          transition={gone ? { duration: 0.8, ease: [0.5, 0, 0.3, 1], opacity: { duration: 0.2 } } : { duration: phase === 'press' ? 0.25 : 0.7, ease: 'easeOut' }}
        >
          <div className="ltr shadow-[0_30px_90px_-20px_rgba(0,0,0,0.8)]" style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: W, height: H, borderRadius: 22 }}>
            <Page person={person} stamped={stamped} />
          </div>
        </motion.div>
        {/* the rubber lands exactly where the mark is printed */}
        <motion.div
          className="pointer-events-none absolute z-10"
          style={{ width: 330 * scale, height: 572 * scale, left: (36 + 145 - 165) * scale, top: (H - 104 - 59 - 500) * scale, transformOrigin: '50% 95%' }}
          initial={{ y: '-130%', rotate: -4 }}
          animate={{ y: touching ? '0%' : '-150%', rotate: touching ? -9 : -4 }}
          transition={{ duration: touching ? 0.74 : 0.8, ease: touching ? [0.7, 0, 0.9, 0.6] : 'easeInOut' }}
        >
          <Hand />
        </motion.div>
      </div>

      <div className="glass w-full max-w-sm rounded-3xl p-6">
        <div className="font-display text-3xl text-gold-soft">دخلوا 2027</div>
        <div className="mt-4 space-y-2">
          <div ref={slot} className="h-[68px]">
            {phase === 'listed' && (
              <motion.div className="flex h-full items-center gap-3 rounded-2xl border border-gold/60 bg-gold/15 px-3" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
                {row(person)}
              </motion.div>
            )}
          </div>
          {others.map((p) => (
            <div key={p.id} className="flex h-[60px] items-center gap-3 rounded-2xl bg-white/5 px-3">
              {row(p)}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
