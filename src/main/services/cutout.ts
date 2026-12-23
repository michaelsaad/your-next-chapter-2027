import { type UtilityProcess, utilityProcess } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

type Reply = { id: number; image?: string; error?: string }

/** Offline background removal: `dir`/worker.cjs with its own node_modules. Photos never leave this computer. */
export class Cutout {
  private proc: UtilityProcess | null = null
  private next = 1
  private waiting = new Map<number, (image: string | null) => void>()

  constructor(private readonly dir: string) {}

  private worker(): UtilityProcess | null {
    const file = join(this.dir, 'worker.cjs')
    if (!existsSync(file)) return null
    if (this.proc) return this.proc
    const p = utilityProcess.fork(file, [], { serviceName: 'cutout', stdio: 'ignore' })
    p.on('message', (r: Reply) => {
      if (r.error) console.error('[cutout]', r.error)
      this.waiting.get(r.id)?.(r.image ?? null)
    })
    p.on('exit', () => {
      this.proc = null
      for (const done of [...this.waiting.values()]) done(null)
    })
    return (this.proc = p)
  }

  /** Transparent PNG, or null when it could not be done (the photo is then used as it is). */
  remove(image: string): Promise<string | null> {
    const p = this.worker()
    if (!p) return Promise.resolve(null)
    const id = this.next++
    return new Promise((resolve) => {
      const done = (r: string | null): void => {
        clearTimeout(timer)
        this.waiting.delete(id)
        resolve(r)
      }
      const timer = setTimeout(() => done(null), 90_000)
      this.waiting.set(id, done)
      p.postMessage({ id, image })
    })
  }

  stop(): void {
    this.proc?.kill()
  }
}
