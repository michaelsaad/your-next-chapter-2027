import { ImagePlus, Trash2, UserRound, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Gender, Participant, PhotoFrame } from '@shared/api'
import { themeFor } from '@/components/card/cardThemes'
import { Portrait } from '@/components/card/ResolutionCard'
import { BRAND } from '@shared/brand'
import { api } from '@/lib/api'
import { clampFrame, defaultFrame, loadImage, pickImageFile, preparePhoto, renderFrame } from '@/lib/image'

const BOX = 340

/** Edit one person: name, notes, and the photo (replace it, drag it, zoom it) with a live look at the card portrait. */
interface Props {
  person: Participant
  onClose: () => void
  /** Called with the saved person, before closing. */
  onSaved?: (p: Participant) => void
  /** Opened by the person themself: the organisers' notes stay hidden. */
  self?: boolean
}

export function PersonEditor({ person, onClose, onSaved, self = false }: Props): React.JSX.Element {
  const [name, setName] = useState(person.name)
  const [gender, setGender] = useState<Gender | null>(person.gender)
  const [notes, setNotes] = useState(person.notes)
  const [src, setSrc] = useState<string | null>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [frame, setFrame] = useState<PhotoFrame | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [photoChanged, setPhotoChanged] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cutting, setCutting] = useState(false)
  /** The other version of a new upload: with its background, or without. */
  const [other, setOther] = useState<{ image: string; frame: PhotoFrame | null; label: string } | null>(null)
  const start = useRef<PhotoFrame | null>(null)
  const drag = useRef<{ x: number; y: number; frame: PhotoFrame } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  const open = async (image: string, f: PhotoFrame | null): Promise<void> => {
    const i = await loadImage(image)
    const first = f ?? defaultFrame(i)
    start.current = first
    setSrc(image)
    setImg(i)
    setFrame(first)
  }

  useEffect(() => {
    let alive = true
    api.participants
      .photoSource(person.id)
      .then((s) => (s && alive ? open(s.image, s.frame) : undefined))
      .catch(() => alive && setError('الصورة مااتفتحتش، ممكن تختار صورة تانية'))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [person.id])

  useEffect(() => {
    if (!img || !frame || !src) return setPreview(null)
    const t = setTimeout(() => setPreview(renderFrame(img, frame, src)), 60)
    return () => clearTimeout(t)
  }, [img, frame, src])

  const change = (f: PhotoFrame): void => {
    if (!img || !src) return
    setFrame(clampFrame(f, img, src))
    setPhotoChanged(true)
  }
  const zoom = (k: number): void => {
    if (!frame) return
    const side = frame.side * k
    change({ side, x: frame.x + (frame.side - side) / 2, y: frame.y + (frame.side - side) / 2 })
  }

  // React's wheel listener is passive, and the page must not scroll while zooming.
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  useEffect(() => {
    const el = box.current
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault()
      zoomRef.current(e.deltaY > 0 ? 1.06 : 0.94)
    }
    el?.addEventListener('wheel', onWheel, { passive: false })
    return () => el?.removeEventListener('wheel', onWheel)
  }, [])

  const replace = async (): Promise<void> => {
    const f = await pickImageFile()
    if (!f) return
    setError('')
    setCutting(true)
    try {
      const p = await preparePhoto(f)
      await open(p.source.image, p.source.frame)
      setOther(p.original ? { image: p.original, frame: null, label: 'سيب الخلفية' } : null)
      if (!p.original && p.source.image.startsWith('data:image/jpeg')) setError('مقدرناش نشيل الخلفية، فالصورة هتتحط زي ما هي')
      setPhotoChanged(true)
    } catch {
      setError('الصورة دي مش راضية تتفتح، جرّب صورة تانية')
    } finally {
      setCutting(false)
    }
  }

  const swap = async (): Promise<void> => {
    if (!other || !src) return
    const back = { image: src, frame, label: other.label === 'سيب الخلفية' ? 'شيل الخلفية' : 'سيب الخلفية' }
    await open(other.image, other.frame)
    setOther(back)
  }

  const removePhoto = (): void => {
    setOther(null)
    setSrc(null)
    setImg(null)
    setFrame(null)
    setPhotoChanged(true)
  }

  const save = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      if (photoChanged) {
        if (img && frame && src) await api.participants.setPhoto(person.id, renderFrame(img, frame, src), { image: src, frame })
        else await api.participants.setPhoto(person.id, null)
      }
      // Saved first on its own: inside `onSaved?.(…)` nothing runs when there is no onSaved.
      const saved = await api.participants.update(person.id, { name: name.trim(), gender, ...(self ? {} : { notes }) })
      onSaved?.(saved)
      onClose()
    } catch {
      setError('التعديل ماتحفظش، جرّب تاني')
      setBusy(false)
    }
  }

  const k = frame ? BOX / frame.side : 1
  const field = 'w-full rounded-xl border border-white/10 bg-ink/60 px-4 py-2.5 text-cream outline-none focus:border-gold/60'
  const small = 'flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm text-mist hover:border-gold/50 hover:text-cream disabled:opacity-40'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <form onSubmit={save} role="dialog" aria-label="تعديل المشارك" className="max-h-full w-full max-w-4xl overflow-y-auto rounded-3xl border border-white/10 bg-night p-7" style={{ backgroundColor: '#12122a' }}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-cream">تعديل {person.name}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-mist hover:bg-white/5 hover:text-cream" title="قفل">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-8">
          <div style={{ width: BOX }}>
            <div
              ref={box}
              data-testid="photo-box"
              className="relative touch-none select-none overflow-hidden rounded-2xl bg-ink"
              style={{ width: BOX, height: BOX, cursor: frame ? 'grab' : 'default' }}
              onPointerDown={(e) => {
                if (!frame) return
                e.currentTarget.setPointerCapture(e.pointerId)
                drag.current = { x: e.clientX, y: e.clientY, frame }
              }}
              onPointerMove={(e) => {
                const d = drag.current
                if (d) change({ side: d.frame.side, x: d.frame.x - (e.clientX - d.x) / k, y: d.frame.y - (e.clientY - d.y) / k })
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
            >
              {img && frame && src ? (
                <>
                  <img
                    src={src}
                    draggable={false}
                    alt=""
                    className="absolute max-w-none"
                    style={{ left: -frame.x * k, top: -frame.y * k, width: img.naturalWidth * k, height: img.naturalHeight * k }}
                  />
                  <div className="pointer-events-none absolute inset-0 rounded-full border-2 border-gold/80" style={{ boxShadow: '0 0 0 400px rgba(8,8,20,.45)' }} />
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-mist">{loading ? 'بنفتح الصورة...' : <UserRound className="h-20 w-20 opacity-40" />}</div>
              )}
              {cutting && <div className="absolute inset-0 flex items-center justify-center bg-ink/80 text-cream">بنشيل الخلفية...</div>}
            </div>

            <div dir="ltr" className="mt-3 flex items-center gap-3 text-mist">
              <button type="button" onClick={() => zoom(1.1)} disabled={!frame} className="p-1 hover:text-cream" title="صغّر">
                <ZoomOut className="h-5 w-5" />
              </button>
              <input
                type="range"
                dir="ltr"
                aria-label="تكبير الصورة"
                className="flex-1 accent-[#d9b567]"
                min={0}
                max={100}
                disabled={!frame}
                value={img && frame ? 100 - (Math.log(frame.side / (Math.min(img.naturalWidth, img.naturalHeight) * 0.15)) / Math.log(12)) * 100 : 0}
                onChange={(e) => {
                  if (!img || !frame) return
                  zoom((Math.min(img.naturalWidth, img.naturalHeight) * 0.15 * Math.pow(12, (100 - Number(e.target.value)) / 100)) / frame.side)
                }}
              />
              <button type="button" onClick={() => zoom(0.9)} disabled={!frame} className="p-1 hover:text-cream" title="كبّر">
                <ZoomIn className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-center text-xs text-mist">اسحب الصورة تحركها، ولف بكرة الماوس تكبّر وتصغّر</p>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => void replace()} disabled={cutting} className={small}>
                <ImagePlus className="h-4 w-4" /> {src ? 'غيّر الصورة' : 'اختار صورة'}
              </button>
              {other && (
                <button type="button" onClick={() => void swap()} className={small}>
                  {other.label}
                </button>
              )}
              <button type="button" disabled={!frame} onClick={() => start.current && change(start.current)} className={small}>
                رجّعها زي ما كانت
              </button>
              <button type="button" disabled={!src} onClick={removePhoto} className={small} title="شيل الصورة">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex min-w-72 flex-1 flex-col gap-4">
            <div className="flex flex-col items-center rounded-2xl py-5" style={{ background: themeFor('CONSISTENCY').bg }}>
              <div className="mb-2 text-xs text-mist">شكلها في الكارت</div>
              {preview ? <Portrait photo={preview} t={themeFor('CONSISTENCY')} size={150} /> : <div className="h-[168px]" />}
              <div className="mt-2 text-[22px] font-bold leading-tight text-cream">{name || '...'}</div>
            </div>
            <label className="block text-sm text-mist">
              الاسم
              <input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={`${field} mt-1 text-base`} />
            </label>
            <div className="flex gap-2">
              {(['m', 'f'] as const).map((g) => (
                <button
                  type="button"
                  key={g}
                  onClick={() => setGender(gender === g ? null : g)}
                  className={`rounded-xl border px-5 py-2 text-sm ${gender === g ? 'border-gold bg-gold/15 text-gold-soft' : 'border-white/10 text-mist'}`}
                >
                  {g === 'm' ? 'شاب' : 'شابة'}
                </button>
              ))}
            </div>
            {!self && (
              <label className="block text-sm text-mist">
                ملاحظات (لل{BRAND.team} بس)
                <input value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} className={`${field} mt-1`} />
              </label>
            )}
            {error && <div className="text-sm text-rose">{error}</div>}
            <div className="mt-auto flex justify-end gap-3">
              <button type="button" onClick={onClose} className="rounded-xl px-5 py-2.5 text-mist hover:text-cream">
                إلغاء
              </button>
              <button disabled={busy || cutting || !name.trim()} className="btn-gold rounded-xl px-8 py-2.5 font-bold disabled:opacity-50">
                {busy ? 'بنحفظ...' : 'احفظ'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
