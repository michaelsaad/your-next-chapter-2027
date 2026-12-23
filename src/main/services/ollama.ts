import type { JsonWriter } from '@shared/ai/insight'
import type { Writer } from '@shared/ai/reader'

const NUM_CTX = 4096
const base = (url: string): string => url.replace(/\/$/, '')

/** One short line from a model running on this computer through Ollama. */
export function ollamaWriter(url: string, model: string): Writer {
  return async (prompt, temperature) => {
    const res = await fetch(`${base(url)}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        keep_alive: '3h',
        messages: [{ role: 'user', content: prompt }],
        options: { temperature, num_ctx: NUM_CTX, num_predict: 48, stop: ['\n'] }
      })
    })
    if (!res.ok) throw new Error(`ollama HTTP ${res.status}`)
    return ((await res.json()) as { message?: { content?: string } }).message?.content ?? ''
  }
}

/** A JSON answer that follows a schema, for the full reading. Same context size as the other calls, so the model is never reloaded. */
export function ollamaJson(url: string, model: string): JsonWriter {
  return async (system, user, schema, temperature, shots = []) => {
    const res = await fetch(`${base(url)}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        keep_alive: '3h',
        format: schema,
        messages: [
          { role: 'system', content: system },
          ...shots.flatMap(([u, a]) => [
            { role: 'user', content: u },
            { role: 'assistant', content: a }
          ]),
          { role: 'user', content: user }
        ],
        options: { temperature, top_p: 0.95, num_ctx: NUM_CTX, num_predict: 600 }
      })
    })
    if (!res.ok) throw new Error(`ollama HTTP ${res.status}`)
    return ((await res.json()) as { message?: { content?: string } }).message?.content ?? ''
  }
}

/** Loads the model before the first person finishes, so nobody waits for it. */
export async function warmUp(url: string, model: string): Promise<void> {
  await fetch(`${base(url)}/api/chat`, {
    method: 'POST',
    body: JSON.stringify({ model, stream: false, think: false, keep_alive: '3h', messages: [{ role: 'user', content: 'أهلا' }], options: { num_ctx: NUM_CTX, num_predict: 1 } }),
    signal: AbortSignal.timeout(90_000)
  }).catch(() => {})
}

/** Health check for the settings screen. */
export async function pingOllama(url: string, model: string): Promise<{ ok: boolean; hasModel: boolean }> {
  try {
    const res = await fetch(`${base(url)}/api/tags`, { signal: AbortSignal.timeout(3000) })
    const names = ((await res.json()) as { models?: { name: string }[] }).models?.map((m) => m.name) ?? []
    return { ok: true, hasModel: names.some((n) => n === model || n.startsWith(`${model}:`)) }
  } catch {
    return { ok: false, hasModel: false }
  }
}
