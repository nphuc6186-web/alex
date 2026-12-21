import { Series } from 'remotion';
import type { Scene } from '../lib/db/types';
import { SceneClip } from './SceneClip';
import { sceneDurationInFrames } from './duration';

export type LongFormVideoProps = {
  scenes: Scene[];
};

export function LongFormVideo({ scenes }: LongFormVideoProps) {
  return (
    <Series>
      {scenes.map((scene) => (
        <Series.Sequence key={scene.id} durationInFrames={sceneDurationInFrames(scene)}>
          <SceneClip scene={scene} />
        </Series.Sequence>
      ))}
    </Series>
  );
}
