import type { WordTimestamp } from '../db/types';

export interface TtsSynthesisResult {
  audioBuffer: Buffer;
  wordTimestamps: WordTimestamp[];
}

export interface TtsProvider {
  synthesize(text: string): Promise<TtsSynthesisResult>;
}
