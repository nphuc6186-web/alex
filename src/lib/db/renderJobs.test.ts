import { beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { createDb } from './createDb';
import { insertProject } from './projects';
import { insertRenderJob, updateRenderJobStatus, getRenderJob, getLatestRenderJobByProject } from './renderJobs';

describe('render jobs CRUD', () => {
  let db: Database.Database;
  let projectId: number;

  beforeEach(() => {
    db = createDb(':memory:');
    projectId = insertProject(db, { title: 'Odin', mythologicalFigure: 'Odin' }).id;
  });

  it('insertRenderJob starts with status queued', () => {
    const job = insertRenderJob(db, projectId, 'long_form');
    expect(job.status).toBe('queued');
    expect(job.type).toBe('long_form');
    expect(job.projectId).toBe(projectId);
  });

  it('updateRenderJobStatus to failed persists the failure reason', () => {
    const job = insertRenderJob(db, projectId, 'long_form');
    updateRenderJobStatus(db, job.id, 'failed', { failureReason: 'x' });
    const fetched = getRenderJob(db, job.id);
    expect(fetched?.status).toBe('failed');
    expect(fetched?.failureReason).toBe('x');
  });

  it('updateRenderJobStatus to done persists the output file path', () => {
    const job = insertRenderJob(db, projectId, 'long_form');
    updateRenderJobStatus(db, job.id, 'done', { outputFilePath: 'y' });
    const fetched = getRenderJob(db, job.id);
    expect(fetched?.status).toBe('done');
    expect(fetched?.outputFilePath).toBe('y');
  });

  it('getLatestRenderJobByProject returns undefined when the project has no job', () => {
    expect(getLatestRenderJobByProject(db, projectId)).toBeUndefined();
  });

  it('getLatestRenderJobByProject returns the most recently inserted job', () => {
    insertRenderJob(db, projectId, 'long_form');
    const second = insertRenderJob(db, projectId, 'long_form');

    expect(getLatestRenderJobByProject(db, projectId)?.id).toBe(second.id);
  });
});
