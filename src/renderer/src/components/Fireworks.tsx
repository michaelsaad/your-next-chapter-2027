import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'

export interface FireworksHandle {
  /** Launch a volley of rockets right now. */
  celebrate(count?: number): void
  /** Explode a burst at a point (0..1 relative coordinates). */
  burstAt(x: number, y: number): void
}

interface Props {
  /** Average rockets per second in idle mode (0 = only on demand). */
  rate?: number
  className?: string
}

const PALETTES = [
  ['#d6b66f', '#f3e2b3', '#fff6da'],
  ['#f3e2b3', '#ffffff', '#d6b66f'],
  ['#f08aa6', '#ffd1dc', '#ffffff'],
  ['#7fd1c7', '#c9f2ec', '#ffffff'],
  ['#8bb8ff', '#d6e6ff', '#ffffff'],
  ['#d6b66f', '#f08aa6', '#fff6da']
]

type Kind = 'peony' | 'ring' | 'willow' | 'crossette'

interface Rocket {
  x: number
  y: number
  vx: number
  vy: number
  targetY: number
  palette: string[]
  trail: { x: number; y: number }[]
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  decay: number
  color: string
  size: number
  drag: number
  gravity: number
  flicker: boolean
  split?: boolean
  px: number
  py: number
}

const rand = (a: number, b: number): number => a + Math.random() * (b - a)

export const Fireworks = forwardRef<FireworksHandle, Props>(function Fireworks({ rate = 0.8, className }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const api = useRef<FireworksHandle>({ celebrate: () => {}, burstAt: () => {} })

  useImperativeHandle(ref, () => ({
    celebrate: (n) => api.current.celebrate(n),
    burstAt: (x, y) => api.current.burstAt(x, y)
  }))

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    let w = 0
    let h = 0
    let dpr = 1
    const rockets: Rocket[] = []
    const sparks: Spark[] = []
    let raf = 0
    let last = performance.now()
    let carry = 0

    const resize = (): void => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const launch = (x = rand(0.12, 0.88) * w): void => {
      const targetY = rand(0.12, 0.42) * h
      const dist = h - targetY
      rockets.push({
        x,
        y: h + 10,
        vx: rand(-0.6, 0.6),
        vy: -Math.sqrt(2 * 0.09 * dist) * rand(1.0, 1.06),
        targetY,
        palette: PALETTES[Math.floor(Math.random() * PALETTES.length)],
        trail: []
      })
    }

    const explode = (x: number, y: number, palette: string[], kind?: Kind): void => {
      const k: Kind = kind ?? (['peony', 'peony', 'ring', 'willow', 'crossette'] as Kind[])[Math.floor(Math.random() * 5)]
      const count = k === 'ring' ? 70 : k === 'willow' ? 90 : 110
      const speed = Math.min(w, h) / 160
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rand(-0.05, 0.05)
        const s = k === 'ring' ? speed * 1.1 : speed * Math.sqrt(Math.random()) * 1.25
        sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 1,
          decay: k === 'willow' ? rand(0.004, 0.007) : rand(0.009, 0.016),
          color: palette[i % palette.length],
          size: k === 'willow' ? 1.6 : rand(1.4, 2.4),
          drag: k === 'willow' ? 0.975 : 0.965,
          gravity: k === 'willow' ? 0.035 : 0.05,
          flicker: k !== 'ring',
          split: k === 'crossette' && i % 6 === 0
        })
      }
      // bright flash core
      sparks.push({ x, y, px: x, py: y, vx: 0, vy: 0, life: 0.55, decay: 0.09, color: '#ffffff', size: 9, drag: 1, gravity: 0, flicker: false })
    }

    api.current = {
      celebrate: (n = 7) => {
        for (let i = 0; i < n; i++) setTimeout(() => launch(), i * 170)
      },
      burstAt: (x, y) => explode(x * w, y * h, PALETTES[Math.floor(Math.random() * PALETTES.length)])
    }

    const tick = (now: number): void => {
      const dt = Math.min(48, now - last) / 16.67
      last = now

      if (rate > 0 && !document.hidden) {
        carry += ((rate * dt) / 60) * rand(0.3, 1.7)
        while (carry >= 1) {
          launch()
          carry -= 1
        }
      }

      // fade previous frame (keeps transparent background, leaves trails)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = `rgba(0,0,0,${0.22 * dt})`
      ctx.fillRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]
        r.trail.push({ x: r.x, y: r.y })
        if (r.trail.length > 10) r.trail.shift()
        r.x += r.vx * dt
        r.y += r.vy * dt
        r.vy += 0.09 * dt
        ctx.strokeStyle = 'rgba(243,226,179,0.55)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(r.trail[0].x, r.trail[0].y)
        for (const p of r.trail) ctx.lineTo(p.x, p.y)
        ctx.stroke()
        ctx.fillStyle = '#fff6da'
        ctx.beginPath()
        ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2)
        ctx.fill()
        if (r.vy >= -0.5 || r.y <= r.targetY) {
          explode(r.x, r.y, r.palette)
          rockets.splice(i, 1)
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.px = s.x
        s.py = s.y
        s.vx *= Math.pow(s.drag, dt)
        s.vy = s.vy * Math.pow(s.drag, dt) + s.gravity * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        s.life -= s.decay * dt
        if (s.split && s.life < 0.55) {
          s.split = false
          for (let j = 0; j < 6; j++) {
            const a = (j / 6) * Math.PI * 2
            sparks.push({ ...s, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6, life: 0.5, decay: 0.02, size: 1.4, split: false })
          }
        }
        if (s.life <= 0) {
          sparks.splice(i, 1)
          continue
        }
        const alpha = s.flicker ? s.life * (0.65 + Math.random() * 0.35) : s.life
        ctx.globalAlpha = Math.max(0, alpha)
        if (s.size > 6) {
          const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 3)
          g.addColorStop(0, 'rgba(255,246,218,0.9)')
          g.addColorStop(1, 'rgba(255,246,218,0)')
          ctx.fillStyle = g
          ctx.fillRect(s.x - s.size * 3, s.y - s.size * 3, s.size * 6, s.size * 6)
        } else {
          ctx.strokeStyle = s.color
          ctx.lineWidth = s.size
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(s.px, s.py)
          ctx.lineTo(s.x, s.y)
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [rate])

  return <canvas ref={canvasRef} className={className ?? 'pointer-events-none absolute inset-0 h-full w-full'} aria-hidden />
})
