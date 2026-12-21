import fs from 'node:fs';
import { db } from '@/lib/db';
import { getLatestRenderJobByProject } from '@/lib/db/renderJobs';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;
  const renderJob = getLatestRenderJobByProject(db, Number(id));

  if (!renderJob || renderJob.status !== 'done' || !renderJob.outputFilePath) {
    return new Response('render output not found', { status: 404 });
  }

  const buffer = fs.readFileSync(renderJob.outputFilePath);
  return new Response(buffer, { headers: { 'Content-Type': 'video/mp4' } });
}
