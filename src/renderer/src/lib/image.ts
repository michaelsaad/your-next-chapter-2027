import type { PhotoFrame, PhotoSource } from '@shared/api'
import { api } from './api'

export function pickImageFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.click()
  })
}

export const AVATAR_SIZE = 560

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = reject
    i.src = src
  })
}

/** Reads an uploaded photo at a sensible size, keeping transparency when it has any. */
export async function fileToSource(file: File, max = 1400): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * k)
    canvas.height = Math.round(img.naturalHeight * k)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return hasAlpha(ctx, canvas) ? canvas.toDataURL('image/webp', 0.92) : canvas.toDataURL('image/jpeg', 0.9)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function hasAlpha(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement): boolean {
  const d = ctx.getImageData(0, 0, c.width, c.height).data
  for (let i = 3; i < d.length; i += 4 * 37) if (d[i] < 200) return true
  return false
}

const isPhotoWithBackground = (src: string): boolean => src.startsWith('data:image/jpeg')

export function defaultFrame(img: HTMLImageElement): PhotoFrame {
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  return { side, x: (img.naturalWidth - side) / 2, y: (img.naturalHeight - side) * 0.3 }
}

/** Keeps the crop sensible: a normal photo must fill the square, a cut-out only has to stay in view. */
export function clampFrame(f: PhotoFrame, img: HTMLImageElement, src: string): PhotoFrame {
  const { naturalWidth: w, naturalHeight: h } = img
  const fill = isPhotoWithBackground(src)
  const side = Math.max(Math.min(w, h) * 0.15, Math.min(f.side, fill ? Math.min(w, h) : Math.max(w, h) * 1.6))
  const range = (v: number, size: number): number => (fill ? Math.max(0, Math.min(size - side, v)) : Math.max(-side * 0.7, Math.min(size - side * 0.3, v)))
  return { side, x: range(f.x, w), y: range(f.y, h) }
}

export function renderFrame(img: HTMLImageElement, f: PhotoFrame, src: string): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = AVATAR_SIZE
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  const k = AVATAR_SIZE / f.side
  ctx.drawImage(img, -f.x * k, -f.y * k, img.naturalWidth * k, img.naturalHeight * k)
  return isPhotoWithBackground(src) ? canvas.toDataURL('image/jpeg', 0.9) : canvas.toDataURL('image/webp', 0.9)
}

/** Frames a cut-out person: head just under the top edge, centred on the head, shoulders filling the circle. */
function frameCutout(img: HTMLImageElement): PhotoFrame | null {
  const k = Math.min(1, 300 / Math.max(img.naturalWidth, img.naturalHeight))
  const c = document.createElement('canvas')
  c.width = Math.round(img.naturalWidth * k)
  c.height = Math.round(img.naturalHeight * k)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, c.width, c.height)
  const d = ctx.getImageData(0, 0, c.width, c.height).data
  const rows: { min: number; max: number }[] = []
  let top = -1
  let bottom = 0
  for (let y = 0; y < c.height; y++) {
    let min = c.width
    let max = -1
    let n = 0
    for (let x = 0; x < c.width; x++)
      if (d[(y * c.width + x) * 4 + 3] > 128) {
        min = Math.min(min, x)
        max = x
        n++
      }
    rows.push({ min, max })
    if (n > 3) {
      if (top < 0) top = y
      bottom = y
    }
  }
  if (top < 0 || bottom - top < 20) return null
  const body = rows.slice(top, bottom + 1).filter((r) => r.max >= 0)
  const width = Math.max(...body.map((r) => r.max)) - Math.min(...body.map((r) => r.min))
  const side = Math.min(width * 1.02, (bottom - top) / 0.94)
  const head = body.slice(0, Math.max(3, Math.round(side * 0.3)))
  const cx = head.reduce((sum, r) => sum + (r.min + r.max) / 2, 0) / head.length
  return { side: side / k, x: (cx - side / 2) / k, y: (top - side * 0.06) / k }
}

export interface PreparedPhoto {
  /** Ready-to-use square avatar. */
  avatar: string
  source: PhotoSource
  /** The upload before its background was removed; null when it could not be removed. */
  original: string | null
}

/** Upload → background removed offline → framed. Falls back to the plain photo if removal fails. */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const plain = await fileToSource(file)
  let image = plain
  if (isPhotoWithBackground(plain)) {
    const png = await api.participants.removeBackground(plain).catch(() => null)
    if (png) {
      const i = await loadImage(png)
      const c = document.createElement('canvas')
      c.width = i.naturalWidth
      c.height = i.naturalHeight
      const ctx = c.getContext('2d')!
      ctx.drawImage(i, 0, 0)
      // Clear the faint haze a busy background leaves around the edges.
      const px = ctx.getImageData(0, 0, c.width, c.height)
      for (let a = 3; a < px.data.length; a += 4) px.data[a] = Math.max(0, Math.min(255, (px.data[a] - 120) * 2.1))
      ctx.putImageData(px, 0, 0)
      if (frameCutout(i)) image = c.toDataURL('image/webp', 0.92)
    }
  }
  const img = await loadImage(image)
  const frame = (!isPhotoWithBackground(image) && frameCutout(img)) || defaultFrame(img)
  return { avatar: renderFrame(img, frame, image), source: { image, frame }, original: image === plain ? null : plain }
}
