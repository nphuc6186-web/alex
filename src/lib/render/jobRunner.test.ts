import { beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { createDb } from '../db/createDb';
import { getProject, insertProject } from '../db/projects';
import { insertRenderJob, getRenderJob } from '../db/renderJobs';
import type { RenderJob } from '../db/types';
import { createJobRunner, type RenderFn } from './jobRunner';

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('createJobRunner', () => {
  let db: Database.Database;
  let projectId: number;

  beforeEach(() => {
    db = createDb(':memory:');
    projectId = insertProject(db, { title: 'Odin', mythologicalFigure: 'Odin' }).id;
  });

  it('processes jobs sequentially and marks them done', async () => {
    const callOrder: number[] = [];
    const renderFn: RenderFn = async (job: RenderJob) => {
      callOrder.push(job.id);
      await wait(10);
      return `output-${job.id}.mp4`;
    };

    const job1 = insertRenderJob(db, projectId, 'long_form');
    const job2 = insertRenderJob(db, projectId, 'long_form');

    const runner = createJobRunner(db, renderFn);
    runner.enqueue(job1.id);
    runner.enqueue(job2.id);

    await wait(50);

    expect(callOrder).toEqual([job1.id, job2.id]);
    expect(getRenderJob(db, job1.id)?.status).toBe('done');
    expect(getRenderJob(db, job1.id)?.outputFilePath).toBe(`output-${job1.id}.mp4`);
    expect(getRenderJob(db, job2.id)?.status).toBe('done');
  });

  it('marks the project done once its render job succeeds', async () => {
    const renderFn: RenderFn = async (job: RenderJob) => `output-${job.id}.mp4`;
    const job = insertRenderJob(db, projectId, 'long_form');

    const runner = createJobRunner(db, renderFn);
    runner.enqueue(job.id);

    await wait(20);

    expect(getProject(db, projectId)?.status).toBe('done');
  });

  it('marks a failing job failed with a reason and keeps processing the queue', async () => {
    const job1 = insertRenderJob(db, projectId, 'long_form');
    const job2 = insertRenderJob(db, projectId, 'long_form');

    const renderFn: RenderFn = async (job: RenderJob) => {
      if (job.id === job1.id) {
        throw new Error('missing asset: x');
      }
      return `output-${job.id}.mp4`;
    };

    const runner = createJobRunner(db, renderFn);
    runner.enqueue(job1.id);
    runner.enqueue(job2.id);

    await wait(50);

    const failed = getRenderJob(db, job1.id);
    expect(failed?.status).toBe('failed');
    expect(failed?.failureReason).toContain('missing asset: x');
    expect(getRenderJob(db, job2.id)?.status).toBe('done');
  });
});
