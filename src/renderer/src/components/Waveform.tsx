import { useEffect, useRef } from 'react'

interface Props {
  /** Returns live levels 0..1; when absent an idle "breathing" wave is drawn. */
  levels?: (bars: number) => number[]
  active: boolean
  color?: string
  className?: string
}

/** Mirrored bar waveform drawn on a canvas. */
export function Waveform({ levels, active, color = '#d6b66f', className }: Props): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const smooth = useRef<number[]>([])

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0
    const bars = 48
    const draw = (t: number): void => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== w * dpr) {
        canvas.width = w * dpr
        canvas.height = h * dpr
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const raw =
        active && levels
          ? levels(bars)
          : Array.from({ length: bars }, (_, i) => 0.06 + 0.05 * Math.sin(t / 600 + i / 3) + 0.03 * Math.sin(t / 250 + i))
      // mirror around the centre for a symmetric look
      const half = raw.slice(0, bars / 2)
      const shaped = [...half.slice().reverse(), ...half]
      smooth.current = shaped.map((v, i) => (smooth.current[i] ?? 0) * 0.6 + v * 0.4)
      const gap = 4
      const bw = (w - gap * (bars - 1)) / bars
      smooth.current.forEach((v, i) => {
        const bh = Math.max(3, v * h * 0.95)
        const x = i * (bw + gap)
        const y = (h - bh) / 2
        const g = ctx.createLinearGradient(0, y, 0, y + bh)
        g.addColorStop(0, '#fff6da')
        g.addColorStop(0.5, color)
        g.addColorStop(1, '#a8833a')
        ctx.fillStyle = g
        ctx.globalAlpha = active ? 0.95 : 0.45
        ctx.beginPath()
        ctx.roundRect(x, y, Math.max(0, bw), bh, Math.max(0, bw / 2))
        ctx.fill()
      })
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [active, levels, color])

  return <canvas ref={ref} className={className ?? 'h-20 w-full max-w-xl'} aria-hidden />
}
