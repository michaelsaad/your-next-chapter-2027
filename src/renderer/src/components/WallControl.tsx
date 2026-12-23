import { MonitorPlay, MonitorX, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '@/lib/api'

/** Small window for the organisers: opens the big screen, brings it back, or puts it away. */
export function WallControl({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [open, setOpen] = useState<boolean | null>(null)
  useEffect(() => {
    void api.wall.isOpen().then(setOpen)
  }, [])

  const run = async (action: () => Promise<void>): Promise<void> => {
    await action()
    onClose()
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div role="dialog" aria-label="شاشة العرض" className="relative w-full max-w-sm rounded-3xl border border-white/10 p-8 text-center" style={{ backgroundColor: '#12122a' }}>
        <button onClick={onClose} aria-label="إغلاق" className="absolute left-4 top-4 rounded-full p-2 text-mist hover:text-cream">
          <X className="h-5 w-5" />
        </button>
        <MonitorPlay className="mx-auto h-9 w-9 text-gold" />
        <h2 className="mt-4 text-xl font-bold text-cream">شاشة العرض</h2>
        <p className="mt-2 h-6 text-sm text-mist">{open === null ? '' : open ? 'مفتوحة دلوقتي' : 'مقفولة دلوقتي'}</p>
        <div className="mt-5 flex flex-col gap-3">
          <button autoFocus onClick={() => void run(api.wall.open)} className="btn-gold flex items-center justify-center gap-2 rounded-xl px-8 py-3 font-bold">
            <MonitorPlay className="h-5 w-5" /> {open ? 'هاتها قدامي' : 'افتحها'}
          </button>
          {open && (
            <button onClick={() => void run(api.wall.close)} className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-8 py-3 text-mist hover:text-cream">
              <MonitorX className="h-5 w-5" /> اقفلها
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
