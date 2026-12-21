import { describe, expect, it, vi } from 'vitest';

const audioBytes = new Uint8Array([1, 2, 3, 4]);

vi.mock('edge-tts-universal', () => ({
  EdgeTTS: vi.fn().mockImplementation(() => ({
    synthesize: vi.fn().mockResolvedValue({
      audio: new Blob([audioBytes]),
      subtitle: [{ type: 'WordBoundary', text: 'Hello', offset: 1_250_000, duration: 2_500_000 }],
    }),
  })),
}));

import { EdgeTtsProvider } from './edgeTtsProvider';

describe('EdgeTtsProvider', () => {
  it('converts 100-nanosecond ticks to seconds and returns the audio buffer', async () => {
    const provider = new EdgeTtsProvider();

    const result = await provider.synthesize('Hello');

    expect(result.wordTimestamps).toEqual([{ text: 'Hello', startSec: 0.125, endSec: 0.375 }]);
    expect(Buffer.isBuffer(result.audioBuffer)).toBe(true);
    expect(Uint8Array.from(result.audioBuffer)).toEqual(audioBytes);
  });
});
