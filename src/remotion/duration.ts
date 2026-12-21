import type { Scene } from '../lib/db/types';

export const FPS = 30;

export function sceneDurationInFrames(scene: Pick<Scene, 'estimatedDurationSec'>, fps: number = FPS): number {
  return Math.round(scene.estimatedDurationSec * fps);
}

export function compositionDurationInFrames(
  scenes: Pick<Scene, 'estimatedDurationSec'>[],
  fps: number = FPS
): number {
  return scenes.reduce((total, scene) => total + sceneDurationInFrames(scene, fps), 0);
}
