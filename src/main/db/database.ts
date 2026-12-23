import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import initSqlJs, { type Database, type SqlValue } from 'sql.js'
import { runMigrations } from './migrations'

// CommonJS in the Electron build, ESM under Vitest.
const req: NodeJS.Require = typeof require === 'function' ? require : createRequire(import.meta.url)

/**
 * SQLite via sql.js (WebAssembly): no native build step, works in Electron and plain Node.
 * The database lives in memory and is flushed to disk atomically after every write.
 */
export class Db {
  private saveTimer: NodeJS.Timeout | null = null

  private constructor(
    private readonly db: Database,
    private readonly file: string | null
  ) {}

  static async open(file: string | null): Promise<Db> {
    const wasm = req.resolve('sql.js/dist/sql-wasm.wasm')
    const SQL = await initSqlJs({ locateFile: () => wasm })
    const data = file && existsSync(file) ? readFileSync(file) : undefined
    const db = new SQL.Database(data)
    db.exec('PRAGMA foreign_keys = ON;')
    const instance = new Db(db, file)
    runMigrations(instance)
    instance.flush()
    return instance
  }

  all<T>(sql: string, params: SqlValue[] = []): T[] {
    const stmt = this.db.prepare(sql)
    try {
      stmt.bind(params)
      const rows: T[] = []
      while (stmt.step()) rows.push(stmt.getAsObject() as T)
      return rows
    } finally {
      stmt.free()
    }
  }

  get<T>(sql: string, params: SqlValue[] = []): T | undefined {
    return this.all<T>(sql, params)[0]
  }

  /** Runs a write and returns the last inserted row id. */
  run(sql: string, params: SqlValue[] = []): number {
    this.db.run(sql, params)
    const id = (this.db.exec('SELECT last_insert_rowid() AS id')[0]?.values[0]?.[0] as number) ?? 0
    this.scheduleSave()
    return id
  }

  exec(sql: string): void {
    this.db.exec(sql)
    this.scheduleSave()
  }

  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN')
    try {
      const out = fn()
      this.db.exec('COMMIT')
      this.scheduleSave()
      return out
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }

  get userVersion(): number {
    return (this.db.exec('PRAGMA user_version')[0]?.values[0]?.[0] as number) ?? 0
  }

  set userVersion(v: number) {
    this.db.exec(`PRAGMA user_version = ${Math.floor(v)}`)
  }

  private scheduleSave(): void {
    if (!this.file) return
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => this.flush(), 250)
  }

  /** Atomic write: temp file then rename, so a crash never leaves a half-written database. */
  flush(): void {
    if (!this.file) return
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = null
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, Buffer.from(this.db.export()))
    renameSync(tmp, this.file)
  }

  close(): void {
    this.flush()
    this.db.close()
  }
}
