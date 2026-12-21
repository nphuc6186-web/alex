import fs from 'node:fs';
import { db } from '@/lib/db';
import { getScene } from '@/lib/db/scenes';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; sceneId: string }> }
): Promise<Response> {
  const { sceneId } = await params;
  const scene = getScene(db, Number(sceneId));

  if (!scene || !scene.audioFilePath) {
    return new Response('scene audio not found', { status: 404 });
  }

  const buffer = fs.readFileSync(scene.audioFilePath);
  return new Response(buffer, { headers: { 'Content-Type': 'audio/mpeg' } });
}
