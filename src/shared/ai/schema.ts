import { z } from 'zod'

const text = z.string().trim().min(1)

export const ReflectionSchema = z.object({
  title: text,
  summary: text,
  strengths: z.array(text).max(6),
  challenges: z.array(text).max(6),
  desiredChanges: z.array(text).max(6),
  direction: text
})

export const ResolutionSchema = z.object({
  title: text,
  statement: text,
  firstStep: text,
  keyword: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .transform((k) => k.toUpperCase())
})

export const AIOutputSchema = z.object({
  reflection: ReflectionSchema,
  resolution: ResolutionSchema,
  confidence: z.enum(['sufficient', 'limited'])
})

export type Reflection = z.infer<typeof ReflectionSchema>
export type Resolution = z.infer<typeof ResolutionSchema>
export type AIOutput = z.infer<typeof AIOutputSchema>

/** Pulls the first JSON object out of a model reply (handles ```json fences and chatter). */
export function extractJson(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced ? fenced[1] : raw
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start === -1 || end <= start) throw new Error('No JSON object found')
  return JSON.parse(body.slice(start, end + 1))
}

export type ParseResult = { ok: true; value: AIOutput } | { ok: false; error: string }

export function parseAIOutput(raw: unknown): ParseResult {
  try {
    const data = typeof raw === 'string' ? extractJson(raw) : raw
    const parsed = AIOutputSchema.safeParse(data)
    if (parsed.success) return { ok: true, value: parsed.data }
    return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
