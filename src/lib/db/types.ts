export type ProjectStatus = 'draft' | 'script_review' | 'voice_review' | 'rendering' | 'done';
export type SceneTag = 'hook' | 'body' | 'climax' | 'twist' | 'outro';
export type PoseTag =
  | 'idle'
  | 'pointing'
  | 'shocked'
  | 'flying'
  | 'fighting'
  | 'praying'
  | 'walking'
  | 'celebrating'
  | 'defeated'
  | 'powerful_glow';
export type BackgroundTag = 'mountain' | 'temple' | 'battlefield' | 'sky' | 'underworld';
export type RenderJobType = 'long_form' | 'short';
export type RenderJobStatus = 'queued' | 'rendering' | 'done' | 'failed';

export interface WordTimestamp {
  text: string;
  startSec: number;
  endSec: number;
}

export interface Project {
  id: number;
  title: string;
  mythologicalFigure: string;
  status: ProjectStatus;
  createdAt: string;
}

export interface Scene {
  id: number;
  projectId: number;
  order: number;
  narrationText: string;
  poseTag: PoseTag;
  backgroundTag: BackgroundTag;
  sceneTag: SceneTag;
  estimatedDurationSec: number;
  audioFilePath: string | null;
  wordTimestamps: WordTimestamp[] | null;
  approved: boolean;
}

export interface RenderJob {
  id: number;
  projectId: number;
  type: RenderJobType;
  status: RenderJobStatus;
  outputFilePath: string | null;
  failureReason: string | null;
  createdAt: string;
}
