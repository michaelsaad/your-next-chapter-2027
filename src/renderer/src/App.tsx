import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { api } from '@/lib/api'
import { Home } from '@/screens/Home'
import { ParticipantFlow } from '@/screens/participant/ParticipantFlow'
import { Admin } from '@/screens/admin/Admin'
import { Wall } from '@/screens/wall/Wall'
import { useApp } from '@/store/app'

/** A separate projector window opens with ?view=wall and only ever shows the public wall. */
const WALL_ONLY = new URLSearchParams(location.search).get('view') === 'wall'

export function App(): React.JSX.Element {
  const { view, go, setSession } = useApp()

  useEffect(() => {
    api.sessions.active().then(setSession).catch(() => setSession(null))
    if (WALL_ONLY) go('wall')
    // The big screen is its own window: it has to notice when an organiser starts another session.
    return api.onDataChanged(() => {
      void api.sessions.active().then((s) => {
        if (JSON.stringify(s) !== JSON.stringify(useApp.getState().session)) setSession(s)
      })
    })
  }, [go, setSession])

  // Ctrl+Shift+H always returns to the start screen (handy for kiosk use).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'h' && !WALL_ONLY) go('home')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={view}
        className="h-full"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.45 }}
      >
        {view === 'home' && <Home />}
        {view === 'participant' && <ParticipantFlow />}
        {view === 'admin' && <Admin />}
        {view === 'wall' && <Wall standalone={WALL_ONLY} />}
      </motion.div>
    </AnimatePresence>
  )
}
