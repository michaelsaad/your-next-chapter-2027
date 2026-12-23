import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { constants, cpus, setPriority } from 'node:os'
import { join } from 'node:path'
import { normalize } from '@shared/ai/arabic'
import type { TranscribeResult } from '@shared/api'

const PORT = 8765

/**
 * Text Whisper reads "before" the recording: it sets Egyptian spelling and well-known names.
 * Never put the question itself here: Whisper then repeats it or drops the start of the answer.
 */
export const HINT =
  'أفلام وكرتون وأغاني: سبونج بوب، بسيط، شفيق، أيرون مان، Avengers، Harry Potter، Pink Floyd، عمرو دياب، تامر حسني، ويجز، فيروز، كونان. ' +
  'النهارده نزلت أشتري عيش وجبنة، والبياع قاللي لسه مجاش، فروّحت وعملت شاي بالنعناع.'

/**
 * Offline speech-to-text: starts whisper.cpp's own server (whisper-server.exe + a ggml model in `dir`)
 * with the app, keeps the model loaded, and stops it on quit. Nothing leaves this computer.
 */
export class WhisperSpeech {
  private proc: ChildProcess | null = null
  private restarts = 0
  private stopped = false

  constructor(
    private readonly dir: string,
    private readonly url = `http://127.0.0.1:${PORT}`
  ) {}

  private files(): { exe: string; model: string } | null {
    if (!existsSync(this.dir)) return null
    const exe = ['whisper-server.exe', join('Release', 'whisper-server.exe')].map((f) => join(this.dir, f)).find(existsSync)
    const model = readdirSync(this.dir).find((f) => /^ggml-.*\.bin$/.test(f))
    return exe && model ? { exe, model: join(this.dir, model) } : null
  }

  get installed(): boolean {
    return this.files() !== null
  }

  start(): void {
    const f = this.files()
    if (!f || this.proc || this.stopped) return
    const p = spawn(f.exe, ['-m', f.model, '-l', 'ar', '-t', String(Math.max(4, cpus().length - 2)), '--host', '127.0.0.1', '--port', String(PORT), '-nt'], { windowsHide: true, stdio: 'ignore' })
    this.proc = p
    // Windows slows down hidden helper programs; someone is waiting for this one.
    try {
      if (p.pid) setPriority(p.pid, constants.priority.PRIORITY_HIGH)
    } catch (e) {
      console.warn('[speech] priority', e)
    }
    p.on('error', (e) => console.error('[speech]', e))
    p.on('exit', (code) => {
      this.proc = null
      if (!this.stopped && this.restarts++ < 3) setTimeout(() => this.start(), 1000)
      else if (!this.stopped) console.error('[speech] server keeps stopping, code', code)
    })
  }

  stop(): void {
    this.stopped = true
    this.proc?.kill()
  }

  async ready(): Promise<boolean> {
    try {
      return (await fetch(this.url, { signal: AbortSignal.timeout(1500) })).ok
    } catch {
      return false
    }
  }

  /** `wav` is 16 kHz mono PCM, made by the renderer from the recording. */
  async transcribe(wav: ArrayBuffer): Promise<TranscribeResult> {
    if (!this.installed) return { ok: false, text: '', reason: 'unavailable' }
    try {
      const form = new FormData()
      form.append('file', new Blob([wav], { type: 'audio/wav' }), 'answer.wav')
      form.append('response_format', 'json')
      form.append('language', 'ar')
      form.append('temperature', '0')
      form.append('prompt', HINT)
      // No audio_ctx shortcut here: smaller windows are faster but were seen dropping the end of the sentence.
      const res = await fetch(`${this.url}/inference`, { method: 'POST', body: form, signal: AbortSignal.timeout(180_000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const text = dropHint(cleanTranscript(((await res.json()) as { text?: string }).text ?? ''))
      return text ? { ok: true, text } : { ok: false, text: '', reason: 'silent' }
    } catch (e) {
      console.error('[speech]', e)
      return { ok: false, text: '', reason: 'unavailable' }
    }
  }
}

const bare = (w: string): string => normalize(w).replace(/\s/g, '')
const HINT_WORDS = ` ${HINT.split(/\s+/).map(bare).join(' ')} `

/** Over silence Whisper may write its own hint back; nobody said that, so runs of 3+ hint words go. */
export function dropHint(text: string): string {
  const words = text.split(' ')
  const keep: string[] = []
  for (let i = 0; i < words.length; ) {
    let n = 0
    while (i + n < words.length && HINT_WORDS.includes(` ${words.slice(i, i + n + 1).map(bare).join(' ')} `)) n++
    if (n >= 3) i += n
    else keep.push(words[i++])
  }
  return keep.join(' ').trim()
}

/** Joins lines, drops sound tags like [موسيقى], and the subtitle credits Whisper invents over silence. */
export function cleanTranscript(raw: string): string {
  return raw
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|♪/g, ' ')
    .replace(/(ترجمة نانسي قنق[ور]*|اشتركوا في القناة)\s*\.?\s*$/, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
