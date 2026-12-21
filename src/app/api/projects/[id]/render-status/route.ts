import { db } from '@/lib/db';
import { getLatestRenderJobByProject } from '@/lib/db/renderJobs';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;
  const renderJob = getLatestRenderJobByProject(db, Number(id));

  if (!renderJob) {
    return Response.json({ error: 'this project has no render job yet' }, { status: 404 });
  }

  return Response.json({ renderJob }, { status: 200 });
}
