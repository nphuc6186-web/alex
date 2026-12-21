import { EdgeTTS } from 'edge-tts-universal';
import type { WordTimestamp } from '../db/types';
import type { TtsProvider, TtsSynthesisResult } from './ttsProvider';

const TICKS_PER_SECOND = 1e7;
const DEFAULT_VOICE = 'en-US-ChristopherNeural';

interface EdgeTtsChunk {
  type: string;
  text?: string;
  offset?: number;
  duration?: number;
}

export class EdgeTtsProvider implements TtsProvider {
  private readonly voice: string;

  constructor(voice: string = DEFAULT_VOICE) {
    this.voice = voice;
  }

  async synthesize(text: string): Promise<TtsSynthesisResult> {
    const tts = new EdgeTTS(text, this.voice);
    const result = (await tts.synthesize()) as { audio: Blob; subtitle: EdgeTtsChunk[] };

    const wordTimestamps: WordTimestamp[] = result.subtitle
      .filter((chunk) => chunk.type === 'WordBoundary')
      .map((chunk) => ({
        text: chunk.text ?? '',
        startSec: (chunk.offset ?? 0) / TICKS_PER_SECOND,
        endSec: ((chunk.offset ?? 0) + (chunk.duration ?? 0)) / TICKS_PER_SECOND,
      }));

    const audioBuffer = Buffer.from(await result.audio.arrayBuffer());

    return { audioBuffer, wordTimestamps };
  }
}
