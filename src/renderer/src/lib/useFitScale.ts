import { useEffect, useState } from 'react'

/** Scale factor so an element of `height` px fits in `share` of the window height (never above `max`). */
export function useFitScale(height: number, share: number, max = 1): number {
  const calc = (): number => Math.min(max, (window.innerHeight * share) / height)
  const [scale, setScale] = useState(calc)
  useEffect(() => {
    const on = (): void => setScale(calc())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }) // eslint-disable-line react-hooks/exhaustive-deps
  return scale
}
