import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { getScenesByProject, updateScene } from '../db/scenes';
import type { TtsProvider } from './ttsProvider';

export interface SceneSynthesisOutcome {
  sceneId: number;
  ok: boolean;
  failureReason?: string;
}

export async function synthesizeProjectScenes(
  db: Database.Database,
  provider: TtsProvider,
  projectId: number,
  projectDir: string
): Promise<SceneSynthesisOutcome[]> {
  const scenes = getScenesByProject(db, projectId);
  const outcomes: SceneSynthesisOutcome[] = [];

  for (const scene of scenes) {
    if (!scene.narrationText.trim()) {
      outcomes.push({ sceneId: scene.id, ok: false, failureReason: 'narration text is empty' });
      continue;
    }

    try {
      const { audioBuffer, wordTimestamps } = await provider.synthesize(scene.narrationText);

      const scenesDir = path.join(projectDir, 'scenes');
      fs.mkdirSync(scenesDir, { recursive: true });
      const audioFilePath = path.join(scenesDir, `${scene.id}.mp3`);
      fs.writeFileSync(audioFilePath, audioBuffer);

      updateScene(db, scene.id, { audioFilePath, wordTimestamps });
      outcomes.push({ sceneId: scene.id, ok: true });
    } catch (error) {
      outcomes.push({
        sceneId: scene.id,
        ok: false,
        failureReason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return outcomes;
}
