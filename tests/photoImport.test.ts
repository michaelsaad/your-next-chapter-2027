import { describe, expect, it } from 'vitest'
import { cropRect, nameFromFile } from '../src/main/services/photoCrop'
import { publicName } from '@shared/demoData'

describe('photo folder import', () => {
  it('takes the name from a Wanted card file name and keeps the number label', () => {
    expect(nameFromFile('Wanted - رامز.png')).toBe('رامز')
    expect(nameFromFile('Wanted - جيهان 2.png')).toBe('جيهان 2')
    expect(nameFromFile('Wanted - بيير سمير.png')).toBe('بيير سمير')
    expect(nameFromFile('فادي.jpg')).toBe('فادي')
  })

  it('crops the fixed head-and-shoulders square on Wanted cards, a top-biased square otherwise', () => {
    expect(cropRect(941, 1672, true)).toEqual({ x: 200, y: 430, width: 540, height: 540 })
    const r = cropRect(1000, 2000, false)
    expect(r.width).toBe(1000)
    expect(r.height).toBe(1000)
    expect(r.y).toBe(150)
    expect(cropRect(1600, 900, false)).toEqual({ x: 350, y: 0, width: 900, height: 900 })
  })

  it('hides temporary number labels and the demo label on public cards', () => {
    expect(publicName('جيهان 2')).toBe('جيهان')
    expect(publicName('جيهان سمير')).toBe('جيهان سمير')
    expect(publicName('فادي (تجريبي)')).toBe('فادي')
  })
})
