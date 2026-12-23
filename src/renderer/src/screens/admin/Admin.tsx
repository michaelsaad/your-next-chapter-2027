import { Download, Home, MonitorPlay, Settings2, Sparkles, Users, CalendarDays } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BrandBar } from '@/components/Brand'
import { api } from '@/lib/api'
import { useApp } from '@/store/app'
import { ParticipantsTab } from './ParticipantsTab'
import { ResultsTab } from './ResultsTab'
import { SessionTab } from './SessionTab'
import { ExportTab } from './ExportTab'
import { SettingsTab } from './SettingsTab'

const TABS = [
  { id: 'participants', label: 'المشاركين', icon: Users },
  { id: 'results', label: 'النتايج', icon: Sparkles },
  { id: 'session', label: 'الجلسة', icon: CalendarDays },
  { id: 'export', label: 'تصدير الكروت', icon: Download },
  { id: 'settings', label: 'الإعدادات', icon: Settings2 }
] as const

type TabId = (typeof TABS)[number]['id']

/** Re-renders children whenever data changes anywhere in the app. */
export function useDataVersion(): number {
  const [v, setV] = useState(0)
  useEffect(() => api.onDataChanged(() => setV((x) => x + 1)), [])
  return v
}

export function Admin(): React.JSX.Element {
  const { go, session } = useApp()
  const [tab, setTab] = useState<TabId>('participants')

  return (
    <div className="flex h-full bg-ink">
      <aside className="flex w-64 shrink-0 flex-col border-l border-white/5 bg-ink-2 p-5">
        <BrandBar compact />
        <div className="mt-6 rounded-2xl bg-white/5 p-3 text-xs text-mist">
          الجلسة الحالية
          <div className="mt-1 text-sm font-bold text-cream">{session?.title ?? '—'}</div>
          <div className="mt-0.5">{session?.status === 'active' ? '🟢 شغالة' : session?.status === 'closed' ? '🔴 مقفولة' : '⚪ مسودة'}</div>
        </div>
        <nav className="mt-6 flex flex-col gap-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-right transition ${
                tab === id ? 'bg-gold/15 text-gold-soft' : 'text-mist hover:bg-white/5 hover:text-cream'
              }`}
            >
              <Icon className="h-5 w-5" /> {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2">
          <button onClick={() => void api.wall.open()} className="flex items-center gap-2 rounded-xl border border-gold/30 px-4 py-3 text-gold hover:bg-gold/10">
            <MonitorPlay className="h-5 w-5" /> افتح شاشة العرض
          </button>
          <button onClick={() => go('home')} className="flex items-center gap-2 rounded-xl px-4 py-3 text-mist hover:bg-white/5 hover:text-cream">
            <Home className="h-5 w-5" /> شاشة البداية
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto p-8">
        {!session ? (
          <div className="text-mist">بنحمّل الجلسة...</div>
        ) : (
          <>
            {tab === 'participants' && <ParticipantsTab />}
            {tab === 'results' && <ResultsTab />}
            {tab === 'session' && <SessionTab />}
            {tab === 'export' && <ExportTab />}
            {tab === 'settings' && <SettingsTab />}
          </>
        )}
      </main>
    </div>
  )
}

export function Title({ children, sub }: { children: React.ReactNode; sub?: string }): React.JSX.Element {
  return (
    <div className="mb-6">
      <h2 className="font-display text-3xl text-gold-soft">{children}</h2>
      {sub && <p className="mt-1 text-sm text-mist">{sub}</p>}
    </div>
  )
}

export const statusBadge = (s: 'pending' | 'approved' | 'rejected' | null): React.JSX.Element => {
  const map = {
    pending: ['bg-amber-400/15 text-amber-300', 'لسه مع صاحبه'],
    approved: ['bg-emerald-400/15 text-emerald-300', 'ظاهر على شاشة العرض'],
    rejected: ['bg-rose/15 text-rose', 'مخفي'],
    none: ['bg-white/5 text-mist', 'لسه مخلصش']
  } as const
  const [cls, label] = map[s ?? 'none']
  return <span className={`rounded-full px-2.5 py-1 text-xs ${cls}`}>{label}</span>
}
