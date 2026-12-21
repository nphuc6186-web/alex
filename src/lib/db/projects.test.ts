import { beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { createDb } from './createDb';
import { insertProject, getProject, updateProjectStatus, listProjects } from './projects';

describe('projects CRUD', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createDb(':memory:');
  });

  it('insertProject returns a row with status draft and an auto id', () => {
    const project = insertProject(db, { title: 'Odin', mythologicalFigure: 'Odin' });
    expect(project.id).toBeGreaterThan(0);
    expect(project.status).toBe('draft');
    expect(project.title).toBe('Odin');
    expect(project.mythologicalFigure).toBe('Odin');
  });

  it('getProject round-trips an inserted project', () => {
    const inserted = insertProject(db, { title: 'Zeus', mythologicalFigure: 'Zeus' });
    const fetched = getProject(db, inserted.id);
    expect(fetched).toEqual(inserted);
  });

  it('updateProjectStatus changes the status', () => {
    const inserted = insertProject(db, { title: 'Ra', mythologicalFigure: 'Ra' });
    updateProjectStatus(db, inserted.id, 'script_review');
    const fetched = getProject(db, inserted.id);
    expect(fetched?.status).toBe('script_review');
  });

  it('listProjects returns every project, most recently created first', () => {
    const first = insertProject(db, { title: 'Ra', mythologicalFigure: 'Ra' });
    const second = insertProject(db, { title: 'Zeus', mythologicalFigure: 'Zeus' });

    const projects = listProjects(db);

    expect(projects.map((p) => p.id)).toEqual([second.id, first.id]);
  });
});
