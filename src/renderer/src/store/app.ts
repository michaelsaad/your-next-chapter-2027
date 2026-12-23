import { create } from 'zustand'
import type { Participant, SurveySession } from '@shared/api'

export type View = 'home' | 'participant' | 'admin' | 'wall'

interface AppState {
  view: View
  session: SurveySession | null
  /** The participant currently going through the survey. */
  participant: Participant | null
  go(view: View): void
  setSession(s: SurveySession | null): void
  setParticipant(p: Participant | null): void
}

export const useApp = create<AppState>((set) => ({
  view: 'home',
  session: null,
  participant: null,
  go: (view) => set({ view }),
  setSession: (session) => set({ session }),
  setParticipant: (participant) => set({ participant })
}))
