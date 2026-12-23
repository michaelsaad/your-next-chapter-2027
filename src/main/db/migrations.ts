import type { Db } from './database'

/** Ordered schema migrations; the database's user_version records how many have run. */
export const MIGRATIONS: { version: number; name: string; sql: string }[] = [
  {
    version: 1,
    name: 'initial schema',
    sql: `
      CREATE TABLE participants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        gender TEXT CHECK (gender IN ('m','f')),
        photo_path TEXT,
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE TABLE survey_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        year INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','closed')),
        created_at TEXT NOT NULL
      );
      CREATE TABLE survey_responses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
        session_id INTEGER NOT NULL REFERENCES survey_sessions(id) ON DELETE CASCADE,
        question_id TEXT NOT NULL,
        audio_path TEXT,
        transcript TEXT NOT NULL DEFAULT '',
        skipped INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        UNIQUE (participant_id, session_id, question_id)
      );
      CREATE TABLE ai_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
        session_id INTEGER NOT NULL REFERENCES survey_sessions(id) ON DELETE CASCADE,
        reflection_json TEXT NOT NULL,
        resolution_json TEXT NOT NULL,
        confidence TEXT NOT NULL DEFAULT 'sufficient',
        engine TEXT NOT NULL DEFAULT 'mock',
        review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','rejected')),
        is_approved INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        UNIQUE (participant_id, session_id)
      );
      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE INDEX idx_responses_participant ON survey_responses(participant_id, session_id);
      CREATE INDEX idx_results_session ON ai_results(session_id, review_status);
    `
  },
  {
    version: 2,
    name: 'participant notes',
    sql: `ALTER TABLE participants ADD COLUMN notes TEXT NOT NULL DEFAULT '';`
  },
  {
    version: 3,
    name: 'editable photos: the uncropped original and where the crop sits on it',
    sql: `ALTER TABLE participants ADD COLUMN photo_source TEXT; ALTER TABLE participants ADD COLUMN photo_frame TEXT;`
  },
  {
    version: 4,
    name: 'which mix of questions each participant got',
    sql: `ALTER TABLE participants ADD COLUMN question_set TEXT;`
  },
  {
    version: 5,
    name: 'people the organisers have hidden',
    sql: `ALTER TABLE participants ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;`
  },
  {
    version: 6,
    name: 'neutral name for the panel password, keeping the one already set',
    sql: `UPDATE OR REPLACE settings SET key = 'staffPassword' WHERE key = 'servantsPassword';`
  }
]

export function runMigrations(db: Db): void {
  const current = db.userVersion
  for (const m of MIGRATIONS) {
    if (m.version <= current) continue
    db.transaction(() => {
      db.exec(m.sql)
      db.userVersion = m.version
    })
  }
}
