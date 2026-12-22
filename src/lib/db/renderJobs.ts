import type Database from 'better-sqlite3';
import type { RenderJob, RenderJobStatus, RenderJobType } from './types';

interface RenderJobRow {
  id: number;
  projectId: number;
  type: RenderJobType;
  status: RenderJobStatus;
  outputFilePath: string | null;
  failureReason: string | null;
  createdAt: string;
}

function rowToRenderJob(row: RenderJobRow): RenderJob {
  return { ...row };
}

export function insertRenderJob(db: Database.Database, projectId: number, type: RenderJobType): RenderJob {
  const result = db
    .prepare('INSERT INTO render_jobs (projectId, type) VALUES (?, ?)')
    .run(projectId, type);
  const job = getRenderJob(db, Number(result.lastInsertRowid));
  if (!job) {
    throw new Error('failed to read back inserted render job');
  }
  return job;
}

export function updateRenderJobStatus(
  db: Database.Database,
  id: number,
  status: RenderJobStatus,
  extra?: { outputFilePath?: string; failureReason?: string }
): void {
  db.prepare(
    'UPDATE render_jobs SET status = ?, outputFilePath = COALESCE(?, outputFilePath), failureReason = COALESCE(?, failureReason) WHERE id = ?'
  ).run(status, extra?.outputFilePath ?? null, extra?.failureReason ?? null, id);
}

export function getRenderJob(db: Database.Database, id: number): RenderJob | undefined {
  const row = db.prepare('SELECT * FROM render_jobs WHERE id = ?').get(id) as RenderJobRow | undefined;
  return row ? rowToRenderJob(row) : undefined;
}

export function getLatestRenderJobByProject(db: Database.Database, projectId: number): RenderJob | undefined {
  const row = db
    .prepare('SELECT * FROM render_jobs WHERE projectId = ? ORDER BY id DESC LIMIT 1')
    .get(projectId) as RenderJobRow | undefined;
  return row ? rowToRenderJob(row) : undefined;
}

export function getRenderJobsByStatuses(db: Database.Database, statuses: RenderJobStatus[]): RenderJob[] {
  const placeholders = statuses.map(() => '?').join(', ');
  const rows = db
    .prepare(`SELECT * FROM render_jobs WHERE status IN (${placeholders})`)
    .all(...statuses) as RenderJobRow[];
  return rows.map(rowToRenderJob);
}
