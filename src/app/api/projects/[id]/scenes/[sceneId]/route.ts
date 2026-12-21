import { db } from '@/lib/db';
import { updateScene } from '@/lib/db/scenes';
import { BACKGROUND_TAGS, POSE_TAGS, SCENE_TAGS } from '@/lib/db/types';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ sceneId: string }> }
): Promise<Response> {
  const { sceneId } = await params;
  const body = (await request.json()) as Record<string, unknown>;

  if (body.poseTag !== undefined && !POSE_TAGS.includes(body.poseTag as (typeof POSE_TAGS)[number])) {
    return Response.json({ error: `poseTag must be one of ${POSE_TAGS.join(', ')}` }, { status: 400 });
  }
  if (
    body.backgroundTag !== undefined &&
    !BACKGROUND_TAGS.includes(body.backgroundTag as (typeof BACKGROUND_TAGS)[number])
  ) {
    return Response.json({ error: `backgroundTag must be one of ${BACKGROUND_TAGS.join(', ')}` }, { status: 400 });
  }
  if (body.sceneTag !== undefined && !SCENE_TAGS.includes(body.sceneTag as (typeof SCENE_TAGS)[number])) {
    return Response.json({ error: `sceneTag must be one of ${SCENE_TAGS.join(', ')}` }, { status: 400 });
  }
  if (typeof body.narrationText === 'string' && body.narrationText.trim() === '') {
    return Response.json({ error: 'narrationText cannot be empty' }, { status: 400 });
  }

  const patch = typeof body.narrationText === 'string' ? { ...body, narrationText: body.narrationText.trim() } : body;

  const scene = updateScene(db, Number(sceneId), patch);
  return Response.json(scene, { status: 200 });
}
