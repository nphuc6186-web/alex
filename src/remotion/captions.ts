import type { WordTimestamp } from '../lib/db/types';

export interface CaptionChunk {
  text: string;
  startSec: number;
  endSec: number;
}

export function buildCaptionChunks(wordTimestamps: WordTimestamp[], wordsPerChunk: number = 4): CaptionChunk[] {
  const chunks: CaptionChunk[] = [];

  for (let i = 0; i < wordTimestamps.length; i += wordsPerChunk) {
    const group = wordTimestamps.slice(i, i + wordsPerChunk);
    chunks.push({
      text: group.map((word) => word.text).join(' '),
      startSec: group[0].startSec,
      endSec: group[group.length - 1].endSec,
    });
  }

  return chunks;
}

export function captionTextAt(chunks: CaptionChunk[], timeSec: number): string {
  const active = chunks.find((chunk) => timeSec >= chunk.startSec && timeSec < chunk.endSec);
  return active?.text ?? '';
}
