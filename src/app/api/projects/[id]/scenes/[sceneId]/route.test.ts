import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject } from '@/lib/db/projects';
import { insertScenes } from '@/lib/db/scenes';

vi.mock('@/lib/db', async () => {
  const { createDb } = await import('@/lib/db/createDb');
  return { db: createDb(':memory:') };
});

import { db as testDb } from '@/lib/db';
import { PATCH } from './route';

describe('PATCH /api/projects/[id]/scenes/[sceneId]', () => {
  let sceneId: number;

  beforeEach(() => {
    const project = insertProject(testDb, { title: 'Odin', mythologicalFigure: 'Odin' });
    const [scene] = insertScenes(testDb, project.id, [
      {
        order: 0,
        narrationText: 'Scene one.',
        poseTag: 'idle',
        backgroundTag: 'mountain',
        sceneTag: 'hook',
        estimatedDurationSec: 5,
      },
    ]);
    sceneId = scene.id;
  });

  function patch(body: unknown) {
    return PATCH(
      new Request('http://localhost', { method: 'PATCH', body: JSON.stringify(body) }),
      { params: Promise.resolve({ sceneId: String(sceneId) }) }
    );
  }

  it('rejects an out-of-enum poseTag', async () => {
    const response = await patch({ poseTag: 'dancing' });
    expect(response.status).toBe(400);
  });

  it('rejects narration text blanked to empty', async () => {
    const response = await patch({ narrationText: '   ' });
    expect(response.status).toBe(400);
  });

  it('accepts a valid patch and returns the updated scene', async () => {
    const response = await patch({ narrationText: 'Updated line.', poseTag: 'flying' });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.narrationText).toBe('Updated line.');
    expect(body.poseTag).toBe('flying');
  });
});
