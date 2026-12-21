import { db } from '@/lib/db';
import { updateProjectStatus } from '@/lib/db/projects';
import { getScenesByProject } from '@/lib/db/scenes';
import { insertRenderJob } from '@/lib/db/renderJobs';
import { renderJobRunner } from '@/lib/render';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;
  const projectId = Number(id);

  const scenes = getScenesByProject(db, projectId);
  const allReady = scenes.every((scene) => scene.approved && Boolean(scene.audioFilePath));

  if (!allReady) {
    return Response.json({ error: 'every scene must be approved and have audio before rendering' }, { status: 400 });
  }

  const renderJob = insertRenderJob(db, projectId, 'long_form');
  updateProjectStatus(db, projectId, 'rendering');
  renderJobRunner.enqueue(renderJob.id);

  return Response.json({ renderJob }, { status: 201 });
}
