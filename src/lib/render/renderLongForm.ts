import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { db } from '../db';
import { getScenesByProject } from '../db/scenes';
import type { RenderJob } from '../db/types';

function buildRenderPublicDir(scenes: { id: number; audioFilePath: string | null }[]): string {
  const renderPublicDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvp-render-public-'));
  fs.cpSync(path.resolve('remotion/public'), renderPublicDir, { recursive: true });

  const audioDir = path.join(renderPublicDir, 'audio');
  fs.mkdirSync(audioDir, { recursive: true });
  for (const scene of scenes) {
    if (scene.audioFilePath) {
      fs.copyFileSync(scene.audioFilePath, path.join(audioDir, `${scene.id}.mp3`));
    }
  }

  return renderPublicDir;
}

export async function renderLongForm(job: RenderJob): Promise<string> {
  const scenes = getScenesByProject(db, job.projectId);
  const renderPublicDir = buildRenderPublicDir(scenes);

  try {
    const serveUrl = await bundle({
      entryPoint: path.resolve('src/remotion/Root.tsx'),
      publicDir: renderPublicDir,
    });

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
  } finally {
    fs.rmSync(renderPublicDir, { recursive: true, force: true });
  }
}
