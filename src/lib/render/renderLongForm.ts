import path from 'node:path';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { db } from '../db';
import { getScenesByProject } from '../db/scenes';
import type { RenderJob } from '../db/types';

export async function renderLongForm(job: RenderJob): Promise<string> {
  const scenes = getScenesByProject(db, job.projectId).map((scene) => ({
    ...scene,
    audioFilePath: scene.audioFilePath ? path.resolve(scene.audioFilePath) : null,
  }));

  const serveUrl = await bundle({ entryPoint: path.resolve('src/remotion/Root.tsx') });

  const composition = await selectComposition({
    serveUrl,
    id: 'LongFormVideo',
    inputProps: { scenes },
  });

  const outputDir = path.resolve(`data/projects/${job.projectId}/output`);
  fs.mkdirSync(outputDir, { recursive: true });
  const outputLocation = path.join(outputDir, 'long_form.mp4');

  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation,
    inputProps: { scenes },
  });

  return outputLocation;
}
