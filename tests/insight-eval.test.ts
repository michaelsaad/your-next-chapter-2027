import { it } from 'vitest'
import { InsightEngine, likeness, type Earlier } from '@shared/ai/insight'
import { privateWord } from '@shared/ai/publicSafe'
import { ReaderEngine } from '@shared/ai/reader'
import { TRAITS } from '@shared/ai/traits'
import { ollamaJson } from '../src/main/services/ollama'
import { MORE, PEOPLE } from './people'

// Real-model check: MODEL=<ollama name> [ONLY=0-5] npx vitest run tests/insight-eval.test.ts --disable-console-intercept
const MODEL = process.env.MODEL
const [from, to] = (process.env.ONLY ?? '0-99').split('-').map(Number)
/** Spelling the microphone gets wrong, so the correction has something to do. */
const mishear = (s: string): string =>
  s.replace(/[أإ]/g, 'ا').replace(/ة(?=\s|$|[.،])/g, 'ه').replace(/بيفصل/g, 'بيفسل').replace(/اللمه/g, 'الامه').replace(/السهر/g, 'الصهر').replace(/[.،,]/g, '')

it.skipIf(!MODEL)('reads people with the local model', async () => {
  const eng = new InsightEngine((s, u, ...r) => (process.env.CLEAN === '0' && !r[2] ? Promise.resolve(JSON.stringify({ text: u })) : ollamaJson('http://127.0.0.1:11434', MODEL!)(s, u, ...r)), MODEL!, () => new ReaderEngine())
  // SEED=n: pretend n people already went, so the last ones choose from what is left.
  const earlier: Earlier[] = TRAITS.filter((_, i) => i % 4 === 1).slice(0, Number(process.env.SEED ?? 0)).map((t) => ({ card: '', title: t.title, word: t.word }))
  const read: string[] = []
  for (const p of [...PEOPLE, ...MORE].slice(from, to + 1)) {
    const heard = process.env.CLEAN === '0' ? p.a.slice() : p.a.map(mishear)
    const t0 = Date.now()
    const clean = await Promise.all(heard.map((a) => eng.clean(a)))
    const t1 = Date.now()
    const o = await eng.analyzeSurvey({ participantName: p.name, gender: p.gender, set: p.set, answers: { q1: heard[0], q2: heard[1], q3: heard[2], q4: heard[3] } }, earlier)
    const out = JSON.stringify(o)
    console.log(`\n## ${p.name} ${p.set} clean ${t1 - t0}ms, reading ${Date.now() - t1}ms${privateWord(out) ? ' !!PRIVATE' : ''}${(p.never ?? []).filter((w) => out.includes(w)).map((w) => ` !!LEAK ${w}`)}`)
    console.log(`  HEARD ${heard.join(' | ')}\n  FIXED ${clean.join(' | ')}`)
    const f = o.reflection
    console.log(`  ${f.title}\n  ${f.summary}\n  + ${f.strengths}\n  ! ${f.challenges}\n  > ${f.direction}\n  CARD ${o.resolution.keyword} “${o.resolution.title}” ${o.resolution.statement}\n  STEP ${o.resolution.firstStep}`)
    for (const l of eng.log) console.log(`     ${l}`)
    earlier.push({ card: o.resolution.statement, title: f.title, word: o.resolution.keyword })
    read.push(f.summary)
  }
  const pairs = read.flatMap((a, i) => read.slice(i + 1).map((b) => likeness(a, b)))
  console.log(`\nWORDS ${earlier.map((e) => e.word).join(' ')}\nLIKENESS max ${Math.max(0, ...pairs).toFixed(2)} avg ${(pairs.reduce((x, y) => x + y, 0) / Math.max(1, pairs.length)).toFixed(2)}`)
}, 580_000)
