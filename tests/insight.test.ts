import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dot, InsightEngine, likeness, quoted, sameSpeech, WORDS, type Earlier } from '@shared/ai/insight'
import { ReaderEngine } from '@shared/ai/reader'

const good = {
  picks: ['slow-morning', 'host', 'list'], detail: 'افطر في البلكونة',
  card: 'هبقى موجود بجد في كل حتة أروحها ومش هسابق الساعة', step: 'هفطر بكرة من غير موبايل'
}
const input = { participantName: 'بيبو', gender: 'm' as const, set: 'A' as const, answers: { q1: 'واحد بيقول انا تحت البيت وهو لسه نايم', q2: 'بشتغل احسن في الامه مع صحابي', q3: 'هوضب المواعيد بتاعتي الاول', q4: 'اصحى بدري وافطر في البلكونه' } }
const engine = (...replies: object[]): InsightEngine => {
  let i = 0
  return new InsightEngine(async (_s, u, schema) => ('kind' in (schema as { properties: object }).properties ? '{"kind":"ok"}' : 'text' in (schema as { properties: object }).properties ? JSON.stringify({ text: u.replace(/"/g, '').replace('الامه', 'اللمة') }) : JSON.stringify(replies[Math.min(i++, replies.length - 1)])), 'x', () => new ReaderEngine())
}

describe('insight', () => {
  it('accepts a fix that sounds the same and refuses a rewrite', () => {
    expect(sameSpeech('بشتغل احسن في الامه وبيفسلني الدوشه', 'بشتغل أحسن في اللمة، وبيفصلني الدوشة.')).toBe(true)
    expect(sameSpeech('بشتغل احسن في الامه', 'الشخص ده بيحب يشتغل وسط ناس كتير')).toBe(false)
  })
  it('quotes only what was really said', () => {
    const said = ['العربية عطلت في نص الطريق، وكملنا مشي.', 'السواقة بالليل مع أغاني قديمة.']
    expect(quoted('أغاني قديمه', said)).toBe('أغاني قديمة')
    expect(quoted('في نص الطريق', said)).toBe('نص الطريق')
    expect(quoted('بتخاف من السفر', said)).toBe('')
    expect(quoted('الطريق وكملنا', said)).toBe('')
  })
  it('reads the corrected words', async () => {
    expect(await engine(good).clean('بشتغل احسن في الامه مع صحابي')).toContain('اللمة')
  })
  it('gives the reading, the card and a word', async () => {
    const o = await engine(good).analyzeSurvey(input)
    expect(o.reflection.summary).toContain('محدش بيزقّه')
    expect(o.reflection.summary).toContain('«افطر في البلكونه»')
    expect(o.resolution).toMatchObject({ statement: `${good.card}.`, keyword: 'PEACE', title: 'No rush today.' })
  })
  it('never offers a trait someone already has', async () => {
    const e: Earlier = { card: '', title: 'Slow Coffee Energy', word: 'PEACE' }
    let offered = ''
    const eng = new InsightEngine(async (_s, u, schema, _t, shots) => (shots ? ((offered = JSON.stringify(schema)), JSON.stringify(good)) : JSON.stringify({ text: u })), 'm', () => new ReaderEngine())
    await eng.analyzeSurvey(input, [e])
    expect(offered).toContain('"host"')
    expect(offered).not.toContain('"slow-morning"')
  })
  it('keeps family off the card', async () => {
    expect((await engine({ ...good, card: 'هكلم أخويا كل أسبوع وهسمعه للآخر من غير استعجال' }).analyzeSurvey(input)).resolution.statement).not.toContain('أخويا')
  })
  it('fixes the spelling of «you» and nothing around it', async () => {
    const o = await engine({ ...good, card: 'هكمل أي حاجة بدأتها لحد الآخر حتى لو كانت صعبة وهأخد وقتي' }).analyzeSurvey(input)
    expect(o.resolution.statement).toContain('كانت صعبة وهاخد وقتي')
  })
  it('replaces only the line that cannot be shown', async () => {
    const bad = { ...good, card: 'هبطل أبقى مكتئب وهرتاح شوية السنة الجاية' }
    const o = await engine(bad, { ...good, step: 'هكتب ورقة صغيرة بكرة الصبح' }).analyzeSurvey(input)
    expect(o.resolution).toMatchObject({ statement: `${good.card}.`, firstStep: `${good.step}.` })
    expect((await engine(bad).analyzeSurvey(input)).resolution.statement).not.toContain('مكتئب')
    expect((await engine({ ...good, detail: 'بتخاف من الزحمة' }).analyzeSurvey(input)).reflection.summary).not.toContain('بتخاف')
    const taken: Earlier = { card: good.card, title: 'x', word: 'JOY' }
    expect((await engine(good).analyzeSurvey(input, [taken])).resolution.statement).not.toContain(good.card)
  })
  it('falls back to the written texts when the model never behaves or is off', async () => {
    expect((await engine({}).analyzeSurvey(input)).resolution.statement).toBeTruthy()
    const off = new InsightEngine(async () => Promise.reject(new Error('off')), 'x', () => new ReaderEngine())
    expect((await off.analyzeSurvey(input)).resolution.statement).toBeTruthy()
  })
  it('uses nothing from an answer the model finds painful or rude', async () => {
    const seen: string[] = []
    const eng = new InsightEngine(async (_s, u, schema, _t, shots) => {
      if (shots) return seen.push(u), JSON.stringify({ ...good, detail: 'السر بتاعي' })
      return 'kind' in (schema as { properties: object }).properties ? JSON.stringify({ kind: u.includes('السر') ? 'sensitive' : 'ok' }) : JSON.stringify({ text: u })
    }, 'x', () => new ReaderEngine())
    const o = await eng.analyzeSurvey({ ...input, answers: { ...input.answers, q2: 'ده السر بتاعي ومحدش يعرفه' } })
    expect(seen.join()).not.toContain('السر')
    expect(JSON.stringify(o)).not.toContain('السر')
  })
  it('never passes on the old sentence of set C, and never says «you said little» to someone we chose not to quote', async () => {
    let seen = ''
    const eng = new InsightEngine(async (_s, u, _x, _t, shots) => (shots ? ((seen = u), JSON.stringify(good)) : JSON.stringify({ text: u })), 'x', () => new ReaderEngine())
    await eng.analyzeSurvey({ ...input, set: 'C', answers: { ...input.answers, q3: 'بقول لنفسي مفيش فايدة، وهبدلها بخطوة خطوة' } })
    expect(seen).not.toContain('مفيش فايدة')
    expect(seen).toContain('خطوة خطوة')
    const o = await eng.analyzeSurvey({ ...input, answers: { q1: 'ماما عندها كانسر وأنا جنبها', q2: '', q3: '', q4: '' } })
    expect(o.confidence).toBe('sufficient')
    expect(o.reflection.summary).not.toContain('مختصر')
  })
  it('has a look for every word', () => {
    const themes = readFileSync('src/renderer/src/components/card/cardThemes.tsx', 'utf8')
    for (const w of Object.keys(WORDS)) expect(themes).toContain(`  ${w}: {`)
    expect(likeness('هبدأ كل يوم بدري', 'هبدأ كل يوم بدري')).toBe(1)
  })
})

describe('card wording', () => {
  it('keeps a hamza that belongs to the verb and drops the one that does not', () => {
    expect(dot('مش هأجّل حاجة وهأكتب كل يوم')).toBe('مش هأجّل حاجة وهكتب كل يوم.')
    expect(dot('هأجل النوم وهأكد الميعاد وهأخرج بدري')).toBe('هأجل النوم وهأكد الميعاد وهخرج بدري.')
  })
  it('repairs «هخرجي» and «هقول لأي حاجة» and leaves real endings alone', () => {
    expect(dot('هخرجي أرسم في الشارع')).toBe('هخرج أرسم في الشارع.')
    expect(dot('هحكي لصحابي وهمشي بدري')).toBe('هحكي لصحابي وهمشي بدري.')
    expect(dot('هقول لأي حاجة بتضايقني')).toBe('هقول لأ لأي حاجة بتضايقني.')
  })
  it('does not quote a piece nobody can follow, nor print a jump from above', async () => {
    const o = await engine({ ...good, detail: 'وصلتهم المطار', card: 'هجرب أقفز من فوق مرة واحدة في السنة الجاية' }).analyzeSurvey({ ...input, answers: { ...input.answers, q1: 'وصلتهم المطار الساعة تلاتة' } })
    expect(o.reflection.summary).not.toContain('وصلتهم')
    expect(o.resolution.statement).not.toContain('أقفز')
  })
  it('does not quote what sounds wrong on its own', async () => {
    const o = await engine({ ...good, detail: 'واحنا نايمين على بعض' }).analyzeSurvey({ ...input, answers: { ...input.answers, q1: 'رجعنا في القطر واحنا نايمين على بعض من التعب' } })
    expect(o.reflection.summary).not.toContain('نايمين')
  })
  it('asks again only for the line that is missing', async () => {
    const asked: string[] = []
    const eng = new InsightEngine(async (_s, u, schema, _t, shots) => {
      if (!shots) return 'kind' in (schema as { properties: object }).properties ? '{"kind":"ok"}' : JSON.stringify({ text: u })
      asked.push(Object.keys((schema as { properties: object }).properties).join())
      return JSON.stringify(asked.length === 1 ? { ...good, card: 'هبطل أبقى مكتئب وهرتاح شوية السنة الجاية' } : { card: good.card })
    }, 'x', () => new ReaderEngine())
    expect((await eng.analyzeSurvey(input)).resolution).toMatchObject({ statement: `${good.card}.`, firstStep: `${good.step}.` })
    expect(asked).toEqual(['link,picks,detail,card,step', 'card'])
  })
})
