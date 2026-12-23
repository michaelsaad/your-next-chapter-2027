import { it } from 'vitest'
import { ReaderEngine } from '@shared/ai/reader'
import { ollamaWriter } from '../src/main/services/ollama'
import { PEOPLE } from './people'

// Real-model check: MODEL=<ollama name> npx vitest run tests/reader-eval.test.ts --disable-console-intercept
const MODEL = process.env.MODEL
it.skipIf(!MODEL)('reads personalities with the local model', async () => {
  const eng = new ReaderEngine(ollamaWriter('http://127.0.0.1:11434', MODEL!), MODEL)
  for (const p of PEOPLE) {
    const t = Date.now()
    const o = await eng.analyzeSurvey({ participantName: p.name, gender: p.gender, set: p.set, answers: { q1: p.a[0], q2: p.a[1], q3: p.a[2], q4: p.a[3] } })
    const out = JSON.stringify(o)
    console.log(`\n## ${p.name} ${p.set} ${Date.now() - t}ms — ${eng.personality}${p.type.includes(eng.personality) ? '' : ` (!! wanted ${p.type})`}${(p.never ?? []).filter((w) => out.includes(w)).map((w) => ` !!LEAK ${w}`)}`)
    const f = o.reflection
    console.log(`  ${f.title}\n  ${f.summary}\n  + ${f.strengths} | - ${f.challenges} | > ${f.desiredChanges.join(' ؛ ')} | ${f.direction}`)
    console.log(`  CARD ${o.resolution.keyword} “${o.resolution.title}” ${o.resolution.statement}\n  STEP ${o.resolution.firstStep}`)
    for (const l of eng.log) console.log(`     ${l}`)
  }
}, 110_000)
