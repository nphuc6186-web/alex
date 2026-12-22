import { db } from '@/lib/db';
import { insertProject, updateProjectStatus } from '@/lib/db/projects';
import { insertScenes } from '@/lib/db/scenes';
import { generateScript, ScriptGenerationError } from '@/lib/script/generateScript';

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json()) as { ideaText?: string; mythologicalFigure?: string };
  const ideaText = body.ideaText?.trim() ?? '';
  const mythologicalFigure = body.mythologicalFigure?.trim() ?? '';

  if (!ideaText || !mythologicalFigure) {
    return Response.json({ error: 'ideaText and mythologicalFigure are required' }, { status: 400 });
  }

  let script;
  try {
    script = await generateScript(ideaText, mythologicalFigure);
  } catch (error) {
    if (error instanceof ScriptGenerationError) {
      return Response.json({ error: error.message }, { status: 502 });
    }
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ error: `script generation failed: ${message}` }, { status: 502 });
  }

  const project = insertProject(db, { title: script.title, mythologicalFigure });
  const scenes = insertScenes(db, project.id, script.scenes);
  updateProjectStatus(db, project.id, 'script_review');

  return Response.json({ project: { ...project, status: 'script_review' }, scenes }, { status: 201 });
}
