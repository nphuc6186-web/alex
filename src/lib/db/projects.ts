import type Database from 'better-sqlite3';
import type { Project, ProjectStatus } from './types';

export function insertProject(
  db: Database.Database,
  data: Pick<Project, 'title' | 'mythologicalFigure'>
): Project {
  const result = db
    .prepare('INSERT INTO projects (title, mythologicalFigure) VALUES (?, ?)')
    .run(data.title, data.mythologicalFigure);
  const project = getProject(db, Number(result.lastInsertRowid));
  if (!project) {
    throw new Error('failed to read back inserted project');
  }
  return project;
}

export function getProject(db: Database.Database, id: number): Project | undefined {
  return db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Project | undefined;
}

export function updateProjectStatus(db: Database.Database, id: number, status: ProjectStatus): void {
  db.prepare('UPDATE projects SET status = ? WHERE id = ?').run(status, id);
}

export function listProjects(db: Database.Database): Project[] {
  return db.prepare('SELECT * FROM projects ORDER BY id DESC').all() as Project[];
}
