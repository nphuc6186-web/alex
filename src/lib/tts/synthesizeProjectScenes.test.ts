import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { createDb } from '../db/createDb';
import { insertProject } from '../db/projects';
import { insertScenes, getScenesByProject } from '../db/scenes';
import type { TtsProvider } from './ttsProvider';
import { synthesizeProjectScenes } from './synthesizeProjectScenes';

function fakeProvider(reject: (text: string) => boolean): TtsProvider {
  return {
    synthesize: async (text: string) => {
      if (reject(text)) {
        throw new Error('tts failed');
      }
      return {
        audioBuffer: Buffer.from(`audio for ${text}`),
        wordTimestamps: [{ text, startSec: 0, endSec: 1 }],
      };
    },
  };
}

describe('synthesizeProjectScenes', () => {
  let db: Database.Database;
  let projectId: number;
  let projectDir: string;

  beforeEach(() => {
    db = createDb(':memory:');
    projectId = insertProject(db, { title: 'Odin', mythologicalFigure: 'Odin' }).id;
    projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvp-project-'));
  });

  it('does not block other scenes when one fails, and leaves the failed scene unwritten', async () => {
    insertScenes(db, projectId, [
      { order: 0, narrationText: 'Scene one.', poseTag: 'idle', backgroundTag: 'mountain', sceneTag: 'hook', estimatedDurationSec: 5 },
      { order: 1, narrationText: 'Scene two.', poseTag: 'pointing', backgroundTag: 'temple', sceneTag: 'body', estimatedDurationSec: 5 },
      { order: 2, narrationText: 'Scene three.', poseTag: 'shocked', backgroundTag: 'sky', sceneTag: 'climax', estimatedDurationSec: 5 },
    ]);

    const provider = fakeProvider((text) => text === 'Scene two.');

    const outcomes = await synthesizeProjectScenes(db, provider, projectId, projectDir);

    expect(outcomes.filter((o) => o.ok)).toHaveLength(2);
    const failed = outcomes.find((o) => !o.ok);
    expect(failed?.failureReason).toBeTruthy();

    const scenes = getScenesByProject(db, projectId);
    const sceneTwo = scenes.find((s) => s.narrationText === 'Scene two.');
    const sceneOne = scenes.find((s) => s.narrationText === 'Scene one.');
    expect(sceneTwo?.audioFilePath).toBeNull();
    expect(sceneOne?.audioFilePath).toBeTruthy();
    expect(fs.existsSync(sceneOne!.audioFilePath!)).toBe(true);
  });

  it('records the real audio duration from the last word timestamp, not the estimate', async () => {
    insertScenes(db, projectId, [
      { order: 0, narrationText: 'Scene one.', poseTag: 'idle', backgroundTag: 'mountain', sceneTag: 'hook', estimatedDurationSec: 5 },
    ]);

    const provider: TtsProvider = {
      synthesize: async (text) => ({
        audioBuffer: Buffer.from(text),
        wordTimestamps: [
          { text: 'Scene', startSec: 0, endSec: 0.4 },
          { text: 'one.', startSec: 0.4, endSec: 1.2 },
        ],
      }),
    };

    await synthesizeProjectScenes(db, provider, projectId, projectDir);

    const [scene] = getScenesByProject(db, projectId);
    expect(scene.audioDurationSec).toBe(1.2);
  });

  it('treats a provider that never resolves as a per-scene failure after the timeout, without blocking other scenes', async () => {
    insertScenes(db, projectId, [
      { order: 0, narrationText: 'Scene one.', poseTag: 'idle', backgroundTag: 'mountain', sceneTag: 'hook', estimatedDurationSec: 5 },
      { order: 1, narrationText: 'Scene two.', poseTag: 'pointing', backgroundTag: 'temple', sceneTag: 'body', estimatedDurationSec: 5 },
    ]);

    const provider: TtsProvider = {
      synthesize: (text) =>
        text === 'Scene one.'
          ? new Promise(() => {})
          : Promise.resolve({ audioBuffer: Buffer.from(text), wordTimestamps: [] }),
    };

    const outcomes = await synthesizeProjectScenes(db, provider, projectId, projectDir, 50);

    const sceneOneOutcome = outcomes.find((o) => o.sceneId === getScenesByProject(db, projectId)[0].id);
    expect(sceneOneOutcome?.ok).toBe(false);
    expect(sceneOneOutcome?.failureReason).toMatch(/timed out/i);
    expect(outcomes.filter((o) => o.ok)).toHaveLength(1);
  });

  it('rejects empty narration text before calling the provider', async () => {
    insertScenes(db, projectId, [
      { order: 0, narrationText: '   ', poseTag: 'idle', backgroundTag: 'mountain', sceneTag: 'hook', estimatedDurationSec: 5 },
    ]);

    let called = false;
    const provider: TtsProvider = {
      synthesize: async (text) => {
        called = true;
        return { audioBuffer: Buffer.from(text), wordTimestamps: [] };
      },
    };

    const outcomes = await synthesizeProjectScenes(db, provider, projectId, projectDir);

    expect(outcomes[0].ok).toBe(false);
    expect(outcomes[0].failureReason).toMatch(/empty/i);
    expect(called).toBe(false);
  });
});
