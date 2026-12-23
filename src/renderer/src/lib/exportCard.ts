import { toPng } from 'html-to-image'
import { api } from './api'

const painted = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))

/** Renders a card element to a 2× PNG data URL (540×675 → 1080×1350). */
export async function cardToPng(node: HTMLElement): Promise<string> {
  await document.fonts.ready
  await api.files.fullSize(true)
  try {
    await painted()
    // First call warms up font/image embedding; the second is the reliable one.
    await toPng(node, { pixelRatio: 1 }).catch(() => undefined)
    return await toPng(node, { pixelRatio: 2 })
  } finally {
    await api.files.fullSize(false)
  }
}

export const safeFileName = (name: string): string =>
  `${name.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-').slice(0, 60) || 'card'}-2027.png`
