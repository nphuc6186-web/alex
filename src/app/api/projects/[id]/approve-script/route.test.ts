import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, getProject, updateProjectStatus } from '@/lib/db/projects';
import { insertScenes } from '@/lib/db/scenes';

vi.mock('@/lib/tts/synthesizeProjectScenes', () => ({
  synthesizeProjectScenes: vi.fn(),
}));
vi.mock('@/lib/db', async () => {
  const { createDb } = await import('@/lib/db/createDb');
  return { db: createDb(':memory:') };
});

import { db as testDb } from '@/lib/db';
import { synthesizeProjectScenes } from '@/lib/tts/synthesizeProjectScenes';
import { POST } from './route';

describe('POST /api/projects/[id]/approve-script', () => {
  beforeEach(() => {
    vi.mocked(synthesizeProjectScenes).mockReset();
  });

  function makeProject() {
    const project = insertProject(testDb, { title: 'Odin', mythologicalFigure: 'Odin' });
    updateProjectStatus(testDb, project.id, 'script_review');
    const scenes = insertScenes(testDb, project.id, [
      {
        order: 0,
        narrationText: 'Scene one.',
        poseTag: 'idle',
        backgroundTag: 'mountain',
        sceneTag: 'hook',
        estimatedDurationSec: 5,
      },
    ]);
    return { project, scenes };
  }

  it('leaves project in script_review when any scene fails', async () => {
    const { project, scenes } = makeProject();
    vi.mocked(synthesizeProjectScenes).mockResolvedValue([
      { sceneId: scenes[0].id, ok: false, failureReason: 'tts failed' },
    ]);

    const response = await POST(new Request('http://localhost'), {
      params: Promise.resolve({ id: String(project.id) }),
    });

    expect(response.status).toBe(207);
    expect(getProject(testDb, project.id)?.status).toBe('script_review');
  });

  it('moves project to voice_review when every scene succeeds', async () => {
    const { project, scenes } = makeProject();
    vi.mocked(synthesizeProjectScenes).mockResolvedValue([{ sceneId: scenes[0].id, ok: true }]);

    const response = await POST(new Request('http://localhost'), {
      params: Promise.resolve({ id: String(project.id) }),
    });

    expect(response.status).toBe(200);
    expect(getProject(testDb, project.id)?.status).toBe('voice_review');
  });
});
