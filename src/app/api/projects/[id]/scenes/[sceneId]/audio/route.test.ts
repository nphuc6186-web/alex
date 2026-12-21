import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject } from '@/lib/db/projects';
import { insertScenes, updateScene } from '@/lib/db/scenes';

vi.mock('@/lib/db', async () => {
  const { createDb } = await import('@/lib/db/createDb');
  return { db: createDb(':memory:') };
});

import { db as testDb } from '@/lib/db';
import { GET } from './route';

describe('GET /api/projects/[id]/scenes/[sceneId]/audio', () => {
  let projectId: number;
  let audioFilePath: string;

  beforeEach(() => {
    const project = insertProject(testDb, { title: 'Odin', mythologicalFigure: 'Odin' });
    projectId = project.id;
    audioFilePath = path.join(os.tmpdir(), `scene-audio-${Date.now()}.mp3`);
    fs.writeFileSync(audioFilePath, 'fake mp3 bytes');
  });

  afterEach(() => {
    if (fs.existsSync(audioFilePath)) fs.unlinkSync(audioFilePath);
  });

  function get(sceneId: number) {
    return GET(new Request('http://localhost'), {
      params: Promise.resolve({ id: String(projectId), sceneId: String(sceneId) }),
    });
  }

  it('returns 404 when the scene has no audio yet', async () => {
    const [scene] = insertScenes(testDb, projectId, [
      {
        order: 0,
        narrationText: 'Hook line.',
        poseTag: 'idle',
        backgroundTag: 'mountain',
        sceneTag: 'hook',
        estimatedDurationSec: 5,
      },
    ]);

    const response = await get(scene.id);
    expect(response.status).toBe(404);
  });

  it('streams the scene audio file with an audio/mpeg content type', async () => {
    const [scene] = insertScenes(testDb, projectId, [
      {
        order: 0,
        narrationText: 'Hook line.',
        poseTag: 'idle',
        backgroundTag: 'mountain',
        sceneTag: 'hook',
        estimatedDurationSec: 5,
      },
    ]);
    updateScene(testDb, scene.id, { audioFilePath });

    const response = await get(scene.id);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('audio/mpeg');
    const buffer = Buffer.from(await response.arrayBuffer());
    expect(buffer.toString()).toBe('fake mp3 bytes');
  });
});
