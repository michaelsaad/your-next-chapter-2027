import { Download, FolderOpen, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { WallCard } from '@shared/api'
import { ResolutionCard } from '@/components/card/ResolutionCard'
import { api } from '@/lib/api'
import { cardToPng, safeFileName } from '@/lib/exportCard'
import { useApp } from '@/store/app'
import { Title, useDataVersion } from './Admin'

export function ExportTab(): React.JSX.Element {
  const session = useApp((s) => s.session)!
  const version = useDataVersion()
  const [cards, setCards] = useState<WallCard[]>([])
  const [current, setCurrent] = useState<WallCard | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number; folder?: string } | null>(null)
  const stage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api.wall.cards(session.id).then(setCards)
  }, [session.id, version])

  const exportAll = async (): Promise<void> => {
    const folder = await api.files.chooseFolder()
    if (!folder) return
    setProgress({ done: 0, total: cards.length })
    for (let i = 0; i < cards.length; i++) {
      flushSync(() => setCurrent(cards[i]))
      await new Promise((r) => requestAnimationFrame(() => r(null)))
      const png = await cardToPng(stage.current!)
      await api.files.writePng(folder, `${String(i + 1).padStart(2, '0')}-${safeFileName(cards[i].name)}`, png)
      setProgress({ done: i + 1, total: cards.length })
    }
    setCurrent(null)
    setProgress({ done: cards.length, total: cards.length, folder })
  }

  return (
    <div>
      <Title sub="بيصدّر كروت القرارات الظاهرة على شاشة العرض (من غير المخفية)، كل كارت صورة PNG بجودة عالية (1080×1350).">تصدير الكروت</Title>
      <div className="glass flex items-center gap-6 rounded-2xl p-6">
        <div className="flex-1">
          <div className="text-4xl font-bold text-gold-soft">{cards.length}</div>
          <div className="text-sm text-mist">كارت ظاهر على شاشة العرض</div>
        </div>
        {progress?.folder && (
          <button onClick={() => void api.files.reveal(progress.folder!)} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-mist hover:text-cream">
            <FolderOpen className="h-5 w-5" /> افتح الفولدر
          </button>
        )}
        <button
          disabled={!cards.length || Boolean(progress && progress.done < progress.total)}
          onClick={() => void exportAll()}
          className="btn-gold flex items-center gap-2 rounded-xl px-6 py-3 font-bold disabled:opacity-40"
        >
          {progress && progress.done < progress.total ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
          {progress && progress.done < progress.total ? `بنصدّر ${progress.done}/${progress.total}` : 'صدّر كل الكروت'}
        </button>
      </div>
      {progress?.folder && <div className="mt-3 text-sm text-emerald-300">اتصدّر {progress.total} كارت ✔</div>}

      <div className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
        {cards.map((c) => (
          <div key={c.id} style={{ width: 216, height: 270 }} className="overflow-hidden rounded-xl">
            <div style={{ transform: 'scale(0.4)', transformOrigin: 'top right' }}>
              <ResolutionCard name={c.name} photo={c.photo} resolution={c.resolution} />
            </div>
          </div>
        ))}
      </div>

      {/* off-screen stage used for full-size rendering */}
      <div className="pointer-events-none fixed -left-[2000px] top-0" aria-hidden>
        {current && <ResolutionCard ref={stage} name={current.name} photo={current.photo} resolution={current.resolution} />}
      </div>
    </div>
  )
}
