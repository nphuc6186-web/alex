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

const DEFAULT_SYNTHESIS_TIMEOUT_MS = 60_000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`TTS synthesis timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

export async function synthesizeProjectScenes(
  db: Database.Database,
  provider: TtsProvider,
  projectId: number,
  projectDir: string,
  timeoutMs: number = DEFAULT_SYNTHESIS_TIMEOUT_MS
): Promise<SceneSynthesisOutcome[]> {
  const scenes = getScenesByProject(db, projectId);
  const outcomes: SceneSynthesisOutcome[] = [];

  for (const scene of scenes) {
    if (!scene.narrationText.trim()) {
      outcomes.push({ sceneId: scene.id, ok: false, failureReason: 'narration text is empty' });
      continue;
    }

    try {
      const { audioBuffer, wordTimestamps } = await withTimeout(
        provider.synthesize(scene.narrationText),
        timeoutMs
      );

      const scenesDir = path.join(projectDir, 'scenes');
      fs.mkdirSync(scenesDir, { recursive: true });
      const audioFilePath = path.join(scenesDir, `${scene.id}.mp3`);
      fs.writeFileSync(audioFilePath, audioBuffer);

      const audioDurationSec =
        wordTimestamps.length > 0 ? wordTimestamps[wordTimestamps.length - 1].endSec : null;
      updateScene(db, scene.id, { audioFilePath, audioDurationSec, wordTimestamps });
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
