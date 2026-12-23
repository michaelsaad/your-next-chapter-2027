import { forwardRef } from 'react'
import type { Resolution } from '@shared/ai/schema'
import { BRAND } from '@shared/brand'
import { publicName } from '@shared/demoData'
import { Logo } from '@/components/Brand'
import { themeFor, type CardTheme } from './cardThemes'

export const CARD_W = 540
export const CARD_H = 675

interface Props {
  name: string
  photo?: string | null
  resolution: Resolution
}

const Label = ({ children, t }: { children: React.ReactNode; t: CardTheme }): React.JSX.Element => (
  <div className="font-en ltr text-[10px] font-semibold uppercase tracking-[0.32em]" style={{ color: t.accent }}>
    {children}
  </div>
)

function Header({ t }: { t: CardTheme }): React.JSX.Element {
  return (
    <div className="flex items-center justify-between">
      <Logo which={1} className="h-9 w-9 bg-white p-px" />
      <Label t={t}>My 2027 Resolution</Label>
      <Logo which={2} className="h-9 w-9" />
    </div>
  )
}

function Footer({ name, photo, t }: { name: string; photo?: string | null; t: CardTheme }): React.JSX.Element {
  return (
    <div className="flex items-center justify-between border-t pt-3" style={{ borderColor: `${t.accent}33` }}>
      <div className="flex items-center gap-3">
        {!photo && <div className="text-[17px] font-bold text-cream">{publicName(name)}</div>}
        {photo && (
          <div className="font-en ltr text-[10px] uppercase tracking-[0.24em]" style={{ color: t.accent }}>
            Your Next Chapter
          </div>
        )}
      </div>
      <div className="text-[11px] text-mist">
        {BRAND.name} · <span className="font-en">2027</span>
      </div>
    </div>
  )
}

/** The person standing in a disc of the card's colour; transparent cut-outs rise a little above its rim. */
export function Portrait({ photo, t, size }: { photo: string; t: CardTheme; size: number }): React.JSX.Element {
  const cutout = !photo.startsWith('data:image/jpeg')
  const disc = { background: `radial-gradient(circle at 50% 30%, ${t.accent}d9, ${t.accent}4d 70%, ${t.accent}26)`, boxShadow: `0 0 0 2px ${t.accent}, 0 10px 36px ${t.accent}40` }
  if (!cutout) return <img src={photo} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size, ...disc }} alt="" />
  const rise = Math.round(size * 0.12)
  return (
    <div className="relative shrink-0" style={{ width: size, height: size + rise }}>
      <div className="absolute inset-x-0 bottom-0 rounded-full" style={{ height: size, ...disc }} />
      <div className="absolute inset-0 overflow-hidden" style={{ borderRadius: `0 0 ${size / 2}px ${size / 2}px` }}>
        <img src={photo} className="absolute bottom-0 left-0 w-full" style={{ height: size, transform: `scale(1.1)`, transformOrigin: 'bottom center' }} alt="" />
      </div>
    </div>
  )
}

const Name = ({ name, className = '' }: { name: string; className?: string }): React.JSX.Element => (
  <div className={`font-bold text-cream ${className}`}>{publicName(name)}</div>
)

/** 0 = roomy … 1 = packed. Keeps the longest allowed texts inside the card when there is a photo. */
function tightness(r: Resolution, narrow: boolean): number {
  const k = narrow ? 0.82 : 1
  const lines = Math.ceil(r.title.length / (30 * k)) + Math.ceil(r.statement.length / (46 * k)) + Math.ceil(r.firstStep.length / (56 * k))
  return Math.max(0, Math.min(1, (lines - (narrow ? 7 : 5)) / 4))
}

function Body({ r, t, tight = 0, align = 'center' }: { r: Resolution; t: CardTheme; tight?: number; align?: 'center' | 'start' }): React.JSX.Element {
  const a = align === 'center' ? 'text-center items-center' : 'text-right items-start'
  return (
    <div className={`flex flex-col ${a}`} style={{ gap: 16 - 6 * tight }}>
      <div className="font-serif ltr italic leading-tight" style={{ color: t.accentSoft, fontSize: 30 - 7 * tight }}>
        “{r.title.replace(/^["“]|["”]$/g, '')}”
      </div>
      <p className="font-semibold text-cream/95" style={{ fontSize: 18 - 2 * tight, lineHeight: 1.8 - 0.2 * tight }}>{r.statement}</p>
      <div className="w-full rounded-2xl px-4" style={{ paddingBlock: 12 - 4 * tight, background: `${t.accent}14`, border: `1px solid ${t.accent}40` }}>
        <Label t={t}>My First Step</Label>
        <div className="mt-1 text-cream/90" style={{ fontSize: 15 - 1 * tight, lineHeight: 1.6 - 0.05 * tight }}>{r.firstStep}</div>
      </div>
    </div>
  )
}

function Word({ r, t, size = 46 }: { r: Resolution; t: CardTheme; size?: number }): React.JSX.Element {
  const fit = Math.min(size, Math.floor(470 / (r.keyword.length * 0.78)))
  return (
    <div className="text-center">
      <Label t={t}>My Word for 2027</Label>
      <div
        className="font-en ltr mt-1 font-semibold uppercase leading-none tracking-[0.12em]"
        style={{ fontSize: fit, color: t.accent, textShadow: `0 0 28px ${t.accent}55` }}
      >
        {r.keyword}
      </div>
    </div>
  )
}

/** The exportable resolution card (540×675 CSS px → 1080×1350 PNG at 2×). */
export const ResolutionCard = forwardRef<HTMLDivElement, Props>(function ResolutionCard({ name, photo, resolution }, ref) {
  const t = themeFor(resolution.keyword)
  const { Motif } = t
  const tight = photo ? tightness(resolution, t.layout === 'side') : 0

  return (
    <div
      ref={ref}
      dir="rtl"
      className="relative overflow-hidden font-ar"
      style={{ width: CARD_W, height: CARD_H, background: t.bg, borderRadius: 28, boxShadow: `inset 0 0 0 1px ${t.accent}40` }}
    >
      {/* inner frame */}
      <div className="pointer-events-none absolute inset-3 rounded-[22px]" style={{ border: `1px solid ${t.accent}26` }} />
      {/* soft glow */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full"
        style={{ background: `radial-gradient(circle, ${t.accent}30, transparent 70%)` }}
      />

      {t.layout === 'classic' && (
        <div className="relative flex h-full flex-col px-9 pb-7 pt-7">
          <Header t={t} />
          {photo ? (
            <div className="relative -mt-3 flex flex-col items-center">
              <div className="pointer-events-none absolute -top-2 h-[190px] w-[300px] opacity-25">
                <Motif accent={t.accent} />
              </div>
              <Portrait photo={photo} t={t} size={Math.round(150 - 16 * tight)} />
              <Name name={name} className="relative mt-2 text-[22px] leading-tight" />
            </div>
          ) : (
            <div className="mx-auto mt-2 h-[112px] w-[112px]">
              <Motif accent={t.accent} />
            </div>
          )}
          <div className="flex flex-1 flex-col justify-center">
            <Body r={resolution} t={t} tight={tight} />
          </div>
          <div className="mb-4">
            <Word r={resolution} t={t} size={46 - 8 * tight} />
          </div>
          <Footer name={name} photo={photo} t={t} />
        </div>
      )}

      {t.layout === 'side' && (
        <div className="relative flex h-full flex-col px-9 pb-7 pt-7">
          <div className="pointer-events-none absolute -left-10 top-16 h-64 w-64 opacity-60">
            <Motif accent={t.accent} />
          </div>
          <Header t={t} />
          {photo && (
            <div className="relative mt-1 flex items-end gap-5">
              <Portrait photo={photo} t={t} size={Math.round(156 - 12 * tight)} />
              <div className="pb-6">
                <Name name={name} className="text-[28px] leading-tight" />
              </div>
            </div>
          )}
          <div className={`relative flex flex-1 gap-5 ${photo ? 'mt-5' : 'mt-8'}`}>
            <div className="flex-1">
              <Body r={resolution} t={t} tight={tight} align="start" />
            </div>
            <div className="flex w-[58px] flex-col items-center justify-end">
              <div
                className="font-en ltr font-semibold uppercase tracking-[0.18em]"
                style={{
                  writingMode: 'vertical-rl',
                  transform: 'rotate(180deg)',
                  fontSize: Math.min(photo ? 44 : 52, Math.floor((photo ? 320 : 420) / (resolution.keyword.length * 0.8))),
                  color: t.accent,
                  textShadow: `0 0 24px ${t.accent}55`
                }}
              >
                {resolution.keyword}
              </div>
            </div>
          </div>
          <div className="mb-3 mt-3 text-left">
            <Label t={t}>My Word for 2027 · {t.labelAr}</Label>
          </div>
          <Footer name={name} photo={photo} t={t} />
        </div>
      )}

      {t.layout === 'poster' && (
        <div className="relative flex h-full flex-col px-9 pb-7 pt-7">
          <div className={`pointer-events-none absolute inset-x-0 h-60 ${photo ? 'top-14 opacity-30' : 'top-0 opacity-80'}`}>
            <Motif accent={t.accent} />
          </div>
          <Header t={t} />
          {photo && (
            <div className="relative -mt-3 flex flex-col items-center">
              <Portrait photo={photo} t={t} size={Math.round(150 - 16 * tight)} />
              <Name name={name} className="mt-2 text-[22px] leading-tight" />
            </div>
          )}
          <div className={`relative ${photo ? (tight > 0.5 ? 'mt-2' : 'mt-4') : 'mt-16'}`}>
            <Word r={resolution} t={t} size={photo ? 48 - 10 * tight : 58} />
          </div>
          <div className="relative flex flex-1 flex-col justify-center">
            <Body r={resolution} t={t} tight={tight} />
          </div>
          <Footer name={name} photo={photo} t={t} />
        </div>
      )}
    </div>
  )
})
