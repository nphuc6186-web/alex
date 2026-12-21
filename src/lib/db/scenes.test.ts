import { beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { createDb } from './createDb';
import { insertProject } from './projects';
import { insertScenes, getScenesByProject, getScene, updateScene } from './scenes';

describe('scenes CRUD', () => {
  let db: Database.Database;
  let projectId: number;

  beforeEach(() => {
    db = createDb(':memory:');
    projectId = insertProject(db, { title: 'Odin', mythologicalFigure: 'Odin' }).id;
  });

  it('insertScenes inserts an ordered batch and returns them with ids and approved: false', () => {
    const scenes = insertScenes(db, projectId, [
      {
        order: 0,
        narrationText: 'Hook line.',
        poseTag: 'idle',
        backgroundTag: 'mountain',
        sceneTag: 'hook',
        estimatedDurationSec: 5,
      },
      {
        order: 1,
        narrationText: 'Body line.',
        poseTag: 'pointing',
        backgroundTag: 'temple',
        sceneTag: 'body',
        estimatedDurationSec: 6,
      },
    ]);

    expect(scenes).toHaveLength(2);
    expect(scenes[0].id).toBeGreaterThan(0);
    expect(scenes[0].order).toBe(0);
    expect(scenes[1].order).toBe(1);
    expect(scenes.every((s) => s.approved === false)).toBe(true);
  });

  it('updateScene can set wordTimestamps and getScenesByProject deserializes it', () => {
    const [scene] = insertScenes(db, projectId, [
      {
        order: 0,
        narrationText: 'Hook line.',
        poseTag: 'idle',
        backgroundTag: 'mountain',
        sceneTag: 'hook',
        estimatedDurationSec: 5,
      },
    ]);

    const timestamps = [{ text: 'Hook', startSec: 0, endSec: 0.4 }];
    updateScene(db, scene.id, { wordTimestamps: timestamps });

    const [fetched] = getScenesByProject(db, projectId);
    expect(fetched.wordTimestamps).toEqual(timestamps);
    expect(typeof fetched.wordTimestamps).not.toBe('string');
  });

  it('getScene returns a single scene by id, or undefined when missing', () => {
    const [scene] = insertScenes(db, projectId, [
      {
        order: 0,
        narrationText: 'Hook line.',
        poseTag: 'idle',
        backgroundTag: 'mountain',
        sceneTag: 'hook',
        estimatedDurationSec: 5,
      },
    ]);

    expect(getScene(db, scene.id)?.id).toBe(scene.id);
    expect(getScene(db, scene.id + 999)).toBeUndefined();
  });
});
