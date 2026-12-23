import { Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { BRAND } from '@shared/brand'
import { api } from '@/lib/api'

const ARABIC_KEYS = 'ضصثقفغعهخحجدشسيبلاتنمكطئءؤرىةوزظ'
const LATIN_KEYS = "qwertyuiop[]asdfghjkl;'zxcvnm,./"
/** Capitals, spaces, Arabic digits and a keyboard left on Arabic do not matter. */
const plain = (s: string): string =>
  s
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/لا/g, 'b')
    .replace(/[\u0621-\u064a]/g, (c) => LATIN_KEYS[ARABIC_KEYS.indexOf(c)] ?? c)

/** Asks for the organisers' password, then calls `onPass`. */
export function StaffGate({ onPass, onClose }: { onPass: () => void; onClose: () => void }): React.JSX.Element {
  const [value, setValue] = useState('')
  const [wrong, setWrong] = useState(false)
  const [choosing, setChoosing] = useState(false)

  useEffect(() => {
    void api.settings.get().then((s) => setChoosing(!s.staffPassword))
  }, [])

  const check = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const { staffPassword } = await api.settings.get()
    if (!staffPassword) {
      await api.settings.set({ staffPassword: value.trim() })
      return onPass()
    }
    if (plain(value) === plain(staffPassword)) return onPass()
    setWrong(true)
    setValue('')
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <form onSubmit={(e) => void check(e)} role="dialog" aria-label={`باسورد ال${BRAND.team}`} className="w-full max-w-sm rounded-3xl border border-white/10 p-8 text-center" style={{ backgroundColor: '#12122a' }}>
        <Lock className="mx-auto h-9 w-9 text-gold" />
        <h2 className="mt-4 text-xl font-bold text-cream">لل{BRAND.team} بس</h2>
        {choosing && <p className="mt-2 text-sm text-mist">أول مرة: اختار باسورد، وهيبقى هو المطلوب بعد كده.</p>}
        <input
          type="password"
          autoFocus
          autoComplete="off"
          aria-label="الباسورد"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setWrong(false)
          }}
          className="ltr mt-5 w-full rounded-xl border border-white/10 bg-ink/60 px-4 py-3 text-center text-xl tracking-[0.3em] text-cream outline-none focus:border-gold/60"
        />
        <div className="mt-2 h-5 text-sm text-rose">{wrong && 'الباسورد غلط، جرّب تاني'}</div>
        <div className="mt-4 flex justify-center gap-3">
          <button type="button" onClick={onClose} className="rounded-xl px-5 py-2.5 text-mist hover:text-cream">
            إلغاء
          </button>
          <button disabled={!value.trim()} className="btn-gold rounded-xl px-8 py-2.5 font-bold disabled:opacity-50">
            ادخل
          </button>
        </div>
      </form>
    </div>,
    document.body
  )
}
