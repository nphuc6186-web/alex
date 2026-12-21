import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getProject } from '@/lib/db/projects';
import { getScenesByProject } from '@/lib/db/scenes';
import { getLatestRenderJobByProject } from '@/lib/db/renderJobs';
import { ProjectReview } from './ProjectReview';

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);

  const project = getProject(db, projectId);
  if (!project) {
    notFound();
  }

  const scenes = getScenesByProject(db, projectId);
  const renderJob = getLatestRenderJobByProject(db, projectId);

  return <ProjectReview project={project} initialScenes={scenes} initialRenderJob={renderJob ?? null} />;
}
