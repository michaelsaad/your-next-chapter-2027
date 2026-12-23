import type { AppApi } from '@shared/api'
import { createBrowserApi } from './browserApi'

declare global {
  interface Window {
    api?: AppApi
  }
}

/** The Electron preload bridge; falls back to an in-memory API in a plain browser (dev:web). */
export const api: AppApi = window.api ?? createBrowserApi()
export const isElectron = Boolean(window.api)
