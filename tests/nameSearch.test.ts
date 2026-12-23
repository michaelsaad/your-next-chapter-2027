import { expect, it } from 'vitest'
import { searchNames } from '@shared/nameSearch'

const people = ['ڤالنتينا', 'نڤين', 'كريستين', 'روبرت', 'چاكلين', 'هنّا', 'سليم', 'إدوارد', 'دينيس'].map((name) => ({ name }))
const find = (q: string): string[] => searchNames(people, q).map((p) => p.name)

it('finds a name however it is spelled', () => {
  expect(find('فالنتينا')).toEqual(['ڤالنتينا'])
  expect(find('نيفن')).toEqual(['نڤين'])
  expect(find('هنا')).toEqual(['هنّا'])
  expect(find('جاكلينا')).toEqual(['چاكلين'])
  for (const [q, name] of [['Valentina', 'ڤالنتينا'], ['Christine', 'كريستين'], ['kristin', 'كريستين'], ['Robert', 'روبرت'], ['Edward', 'إدوارد'], ['Dennis', 'دينيس'], ['Selim', 'سليم']]) expect(find(q)).toContain(name)
})
it('shows everyone for an empty box and nobody for a name that is not there', () => {
  expect(find(' ')).toHaveLength(people.length)
  expect(find('طارق')).toEqual([])
})
