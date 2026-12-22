import type { Scene } from '../lib/db/types';

export const FPS = 30;

export function sceneDurationInFrames(
  scene: Pick<Scene, 'estimatedDurationSec'> & Partial<Pick<Scene, 'audioDurationSec'>>,
  fps: number = FPS
): number {
  const durationSec = scene.audioDurationSec ?? scene.estimatedDurationSec;
  return Math.round(durationSec * fps);
}

export function compositionDurationInFrames(
  scenes: (Pick<Scene, 'estimatedDurationSec'> & Partial<Pick<Scene, 'audioDurationSec'>>)[],
  fps: number = FPS
): number {
  return scenes.reduce((total, scene) => total + sceneDurationInFrames(scene, fps), 0);
}
