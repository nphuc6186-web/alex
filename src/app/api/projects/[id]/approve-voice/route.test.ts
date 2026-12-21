import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, getProject } from '@/lib/db/projects';
import { insertScenes, updateScene } from '@/lib/db/scenes';
import { getRenderJob } from '@/lib/db/renderJobs';

vi.mock('@/lib/db', async () => {
  const { createDb } = await import('@/lib/db/createDb');
  return { db: createDb(':memory:') };
});
vi.mock('@/lib/render', () => ({
  renderJobRunner: { enqueue: vi.fn() },
}));

import { db as testDb } from '@/lib/db';
import { renderJobRunner } from '@/lib/render';
import { POST } from './route';

describe('POST /api/projects/[id]/approve-voice', () => {
  beforeEach(() => {
    vi.mocked(renderJobRunner.enqueue).mockReset();
  });

  function makeProject(sceneOverrides: Array<Partial<{ approved: boolean; audioFilePath: string | null }>>) {
    const project = insertProject(testDb, { title: 'Odin', mythologicalFigure: 'Odin' });
    const scenes = insertScenes(
      testDb,
      project.id,
      sceneOverrides.map((_, i) => ({
        order: i,
        narrationText: `Scene ${i}.`,
        poseTag: 'idle' as const,
        backgroundTag: 'mountain' as const,
        sceneTag: 'hook' as const,
        estimatedDurationSec: 5,
      }))
    );
    scenes.forEach((scene, i) => {
      updateScene(testDb, scene.id, {
        approved: sceneOverrides[i].approved ?? true,
        audioFilePath:
          'audioFilePath' in sceneOverrides[i] ? (sceneOverrides[i].audioFilePath ?? null) : '/tmp/scene.mp3',
      });
    });
    return project;
  }

  it('rejects when a scene is not approved and inserts no render job', async () => {
    const project = makeProject([{ approved: true }, { approved: false }]);

    const response = await POST(new Request('http://localhost', { method: 'POST' }), {
      params: Promise.resolve({ id: String(project.id) }),
    });

    expect(response.status).toBe(400);
    expect(renderJobRunner.enqueue).not.toHaveBeenCalled();
  });

  it('rejects when a scene has no audioFilePath', async () => {
    const project = makeProject([{ approved: true, audioFilePath: null }]);

    const response = await POST(new Request('http://localhost', { method: 'POST' }), {
      params: Promise.resolve({ id: String(project.id) }),
    });

    expect(response.status).toBe(400);
    expect(renderJobRunner.enqueue).not.toHaveBeenCalled();
  });

  it('creates a render job and enqueues it when every scene is ready', async () => {
    const project = makeProject([{ approved: true }, { approved: true }]);

    const response = await POST(new Request('http://localhost', { method: 'POST' }), {
      params: Promise.resolve({ id: String(project.id) }),
    });
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.renderJob.projectId).toBe(project.id);
    expect(renderJobRunner.enqueue).toHaveBeenCalledWith(body.renderJob.id);
    expect(getProject(testDb, project.id)?.status).toBe('rendering');
    expect(getRenderJob(testDb, body.renderJob.id)?.type).toBe('long_form');
  });
});
