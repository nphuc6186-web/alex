import type Database from 'better-sqlite3';
import { getRenderJob, getRenderJobsByStatuses, updateRenderJobStatus } from '../db/renderJobs';
import { updateProjectStatus } from '../db/projects';
import type { RenderJob } from '../db/types';

export type RenderFn = (job: RenderJob) => Promise<string>;

export function recoverInterruptedJobs(db: Database.Database): void {
  const staleJobs = getRenderJobsByStatuses(db, ['queued', 'rendering']);
  for (const job of staleJobs) {
    updateRenderJobStatus(db, job.id, 'failed', { failureReason: 'interrupted by server restart' });
    updateProjectStatus(db, job.projectId, 'voice_review');
  }
}

export function createJobRunner(db: Database.Database, renderFn: RenderFn): { enqueue(jobId: number): void } {
  const queue: number[] = [];
  let processing = false;

  async function processQueue(): Promise<void> {
    if (processing) {
      return;
    }
    processing = true;

    while (queue.length > 0) {
      const jobId = queue[0];
      const job = getRenderJob(db, jobId);
      if (job) {
        try {
          const outputFilePath = await renderFn(job);
          updateRenderJobStatus(db, jobId, 'done', { outputFilePath });
          updateProjectStatus(db, job.projectId, 'done');
        } catch (error) {
          updateRenderJobStatus(db, jobId, 'failed', {
            failureReason: error instanceof Error ? error.message : String(error),
          });
          updateProjectStatus(db, job.projectId, 'voice_review');
        }
      }
      queue.shift();
    }

    processing = false;
  }

  return {
    enqueue(jobId: number) {
      updateRenderJobStatus(db, jobId, 'rendering');
      queue.push(jobId);
      void processQueue();
    },
  };
}
