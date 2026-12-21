import { AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Scene } from '../lib/db/types';
import { buildCaptionChunks, captionTextAt } from './captions';
import { sceneDurationInFrames } from './duration';

export interface SceneClipProps {
  scene: Scene;
}

export function SceneClip({ scene }: SceneClipProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const durationInFrames = sceneDurationInFrames(scene, fps);

  const scale = interpolate(frame, [0, durationInFrames], [1, 1.08], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const chunks = buildCaptionChunks(scene.wordTimestamps ?? []);
  const captionText = captionTextAt(chunks, frame / fps);

  const appBaseUrl = process.env.APP_BASE_URL ?? 'http://localhost:3000';
  const audioSrc = scene.audioFilePath
    ? `${appBaseUrl}/api/projects/${scene.projectId}/scenes/${scene.id}/audio`
    : undefined;

  return (
    <AbsoluteFill>
      <AbsoluteFill>
        <Img
          src={staticFile(`backgrounds/${scene.backgroundTag}.svg`)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${scale})`, justifyContent: 'center', alignItems: 'center' }}>
        <Img src={staticFile(`poses/${scene.poseTag}.svg`)} style={{ width: '50%', height: '50%' }} />
      </AbsoluteFill>
      {captionText && (
        <AbsoluteFill
          style={{
            justifyContent: 'flex-end',
            alignItems: 'center',
            paddingBottom: '10%',
          }}
        >
          <div
            style={{
              fontSize: 56,
              fontWeight: 700,
              color: 'white',
              textShadow: '0 2px 8px rgba(0,0,0,0.8)',
              textAlign: 'center',
              maxWidth: '80%',
            }}
          >
            {captionText}
          </div>
        </AbsoluteFill>
      )}
      {audioSrc && <Audio src={audioSrc} />}
    </AbsoluteFill>
  );
}
