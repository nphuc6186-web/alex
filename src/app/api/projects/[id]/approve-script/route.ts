import { db } from '@/lib/db';
import { updateProjectStatus } from '@/lib/db/projects';
import { EdgeTtsProvider } from '@/lib/tts/edgeTtsProvider';
import { synthesizeProjectScenes } from '@/lib/tts/synthesizeProjectScenes';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;
  const projectId = Number(id);
  const projectDir = `data/projects/${projectId}`;

  const outcomes = await synthesizeProjectScenes(db, new EdgeTtsProvider(), projectId, projectDir);

  const allOk = outcomes.every((outcome) => outcome.ok);
  if (allOk) {
    updateProjectStatus(db, projectId, 'voice_review');
  }

  return Response.json({ outcomes }, { status: allOk ? 200 : 207 });
}
