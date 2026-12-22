import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb } from '@/lib/db/createDb';
import { ScriptGenerationError, type GeneratedScript } from '@/lib/script/generateScript';

vi.mock('@/lib/script/generateScript', async () => {
  const actual = await vi.importActual<typeof import('@/lib/script/generateScript')>('@/lib/script/generateScript');
  return { ...actual, generateScript: vi.fn() };
});
vi.mock('@/lib/db', () => ({
  db: createDb(':memory:'),
}));

import { generateScript } from '@/lib/script/generateScript';
import { POST } from './route';

describe('POST /api/projects', () => {
  beforeEach(() => {
    vi.mocked(generateScript).mockReset();
  });

  it('returns 400 for an empty idea without calling generateScript', async () => {
    const request = new Request('http://localhost/api/projects', {
      method: 'POST',
      body: JSON.stringify({ ideaText: '   ', mythologicalFigure: 'Odin' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(generateScript).not.toHaveBeenCalled();
  });

  it('creates a project and its scenes for a valid idea', async () => {
    const script: GeneratedScript = {
      title: 'Odin and the Well of Wisdom',
      scenes: [
        {
          order: 0,
          narrationText: 'You wake up as Odin.',
          poseTag: 'idle',
          backgroundTag: 'mountain',
          sceneTag: 'hook',
          estimatedDurationSec: 8,
        },
        {
          order: 1,
          narrationText: 'You trade your eye for wisdom.',
          poseTag: 'shocked',
          backgroundTag: 'underworld',
          sceneTag: 'climax',
          estimatedDurationSec: 10,
        },
      ],
    };
    vi.mocked(generateScript).mockResolvedValue(script);

    const request = new Request('http://localhost/api/projects', {
      method: 'POST',
      body: JSON.stringify({ ideaText: 'Odin losing his eye for wisdom', mythologicalFigure: 'Odin' }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.project.status).toBe('script_review');
    expect(body.scenes).toHaveLength(2);
    expect(body.scenes.every((scene: { projectId: number }) => scene.projectId === body.project.id)).toBe(true);
  });

  it('returns a clear error when script generation fails, and saves nothing', async () => {
    vi.mocked(generateScript).mockRejectedValue(new ScriptGenerationError('Claude response failed validation'));

    const request = new Request('http://localhost/api/projects', {
      method: 'POST',
      body: JSON.stringify({ ideaText: 'Odin losing his eye for wisdom', mythologicalFigure: 'Odin' }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toMatch(/claude response failed validation/i);
  });
});
