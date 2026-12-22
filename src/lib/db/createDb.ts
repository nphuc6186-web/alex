import Database from 'better-sqlite3';

export function createDb(path: string): Database.Database {
  const db = new Database(path);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      mythologicalFigure TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE IF NOT EXISTS scenes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER NOT NULL REFERENCES projects(id),
      "order" INTEGER NOT NULL,
      narrationText TEXT NOT NULL,
      poseTag TEXT NOT NULL,
      backgroundTag TEXT NOT NULL,
      sceneTag TEXT NOT NULL,
      estimatedDurationSec REAL NOT NULL,
      audioFilePath TEXT,
      audioDurationSec REAL,
      wordTimestamps TEXT,
      approved INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS render_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER NOT NULL REFERENCES projects(id),
      type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      outputFilePath TEXT,
      failureReason TEXT,
      createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);

  return db;
}
