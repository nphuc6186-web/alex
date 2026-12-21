import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject } from '@/lib/db/projects';
import { insertRenderJob } from '@/lib/db/renderJobs';

vi.mock('@/lib/db', async () => {
  const { createDb } = await import('@/lib/db/createDb');
  return { db: createDb(':memory:') };
});

import { db as testDb } from '@/lib/db';
import { GET } from './route';

describe('GET /api/projects/[id]/render-status', () => {
  let projectId: number;

  beforeEach(() => {
    const project = insertProject(testDb, { title: 'Odin', mythologicalFigure: 'Odin' });
    projectId = project.id;
  });

  function get() {
    return GET(new Request('http://localhost'), { params: Promise.resolve({ id: String(projectId) }) });
  }

  it('returns 404 when the project has no render job yet', async () => {
    const response = await get();
    expect(response.status).toBe(404);
  });

  it('returns the latest render job for the project', async () => {
    insertRenderJob(testDb, projectId, 'long_form');
    const job = insertRenderJob(testDb, projectId, 'long_form');

    const response = await get();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.renderJob.id).toBe(job.id);
  });
});
