import { describe, expect, it } from 'vitest';
import { sceneDurationInFrames, compositionDurationInFrames, FPS } from './duration';

describe('duration', () => {
  it('sceneDurationInFrames converts seconds to frames at the default fps', () => {
    expect(sceneDurationInFrames({ estimatedDurationSec: 5 })).toBe(150);
  });

  it('compositionDurationInFrames sums all scenes', () => {
    const scenes = [{ estimatedDurationSec: 4 }, { estimatedDurationSec: 5 }, { estimatedDurationSec: 6 }];
    expect(compositionDurationInFrames(scenes)).toBe(450);
  });

  it('FPS is 30', () => {
    expect(FPS).toBe(30);
  });
});
