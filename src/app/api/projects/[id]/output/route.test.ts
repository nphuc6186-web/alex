import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject } from '@/lib/db/projects';
import { insertRenderJob, updateRenderJobStatus } from '@/lib/db/renderJobs';

vi.mock('@/lib/db', async () => {
  const { createDb } = await import('@/lib/db/createDb');
  return { db: createDb(':memory:') };
});

import { db as testDb } from '@/lib/db';
import { GET } from './route';

describe('GET /api/projects/[id]/output', () => {
  let projectId: number;
  let outputFilePath: string;

  beforeEach(() => {
    const project = insertProject(testDb, { title: 'Odin', mythologicalFigure: 'Odin' });
    projectId = project.id;
    outputFilePath = path.join(os.tmpdir(), `output-${Date.now()}.mp4`);
    fs.writeFileSync(outputFilePath, 'fake mp4 bytes');
  });

  afterEach(() => {
    if (fs.existsSync(outputFilePath)) fs.unlinkSync(outputFilePath);
  });

  function get() {
    return GET(new Request('http://localhost'), { params: Promise.resolve({ id: String(projectId) }) });
  }

  it('returns 404 when there is no render job yet', async () => {
    const response = await get();
    expect(response.status).toBe(404);
  });

  it('returns 404 when the render job has not finished', async () => {
    insertRenderJob(testDb, projectId, 'long_form');
    const response = await get();
    expect(response.status).toBe(404);
  });

  it('streams the mp4 with a video/mp4 content type once the job is done', async () => {
    const job = insertRenderJob(testDb, projectId, 'long_form');
    updateRenderJobStatus(testDb, job.id, 'done', { outputFilePath });

    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('video/mp4');
    const buffer = Buffer.from(await response.arrayBuffer());
    expect(buffer.toString()).toBe('fake mp4 bytes');
  });
});
