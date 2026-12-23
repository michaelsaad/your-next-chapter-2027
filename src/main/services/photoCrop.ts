import { extname } from 'node:path'

/** "Wanted - جيهان 2.png" → "جيهان 2". The number stays as a temporary label until an organiser renames the person. */
export function nameFromFile(file: string): string {
  return file
    .slice(0, file.length - extname(file).length)
    .replace(/^\s*wanted\s*[-–—_]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Crop rectangle (in source pixels) for the person's photo.
 * The "Wanted" cards (941×1672) have the cut-out person on the sun circle: the head and shoulders sit in a fixed
 * square in the upper middle. Any other picture gets a square crop biased towards the top, where faces usually are.
 */
export function cropRect(width: number, height: number, isWantedCard: boolean): { x: number; y: number; width: number; height: number } {
  if (isWantedCard && Math.abs(width / height - 941 / 1672) < 0.02) {
    const s = width / 941
    return { x: Math.round(200 * s), y: Math.round(430 * s), width: Math.round(540 * s), height: Math.round(540 * s) }
  }
  const side = Math.min(width, height)
  const x = Math.round((width - side) / 2)
  const y = height > width ? Math.round((height - side) * 0.15) : 0
  return { x, y, width: side, height: side }
}
