'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Project, RenderJob, Scene } from '@/lib/db/types';
import { BACKGROUND_TAGS, POSE_TAGS, SCENE_TAGS } from '@/lib/db/types';
import { compositionDurationInFrames, FPS } from '@/remotion/duration';
import { formatDuration } from '@/lib/formatDuration';

interface ProjectReviewProps {
  project: Project;
  initialScenes: Scene[];
  initialRenderJob: RenderJob | null;
}

async function patchScene(projectId: number, sceneId: number, patch: Partial<Scene>): Promise<Scene> {
  const response = await fetch(`/api/projects/${projectId}/scenes/${sceneId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error ?? 'failed to update scene');
  }
  return body;
}

export function ProjectReview({ project, initialScenes, initialRenderJob }: ProjectReviewProps) {
  const router = useRouter();
  const [scenes, setScenes] = useState(initialScenes);
  const [renderJob, setRenderJob] = useState(initialRenderJob);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (project.status !== 'rendering') {
      return;
    }
    const interval = setInterval(async () => {
      const response = await fetch(`/api/projects/${project.id}/render-status`);
      if (response.ok) {
        const body = await response.json();
        setRenderJob(body.renderJob);
        if (body.renderJob.status !== 'queued' && body.renderJob.status !== 'rendering') {
          router.refresh();
        }
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [project.status, project.id, router]);

  async function updateSceneField(sceneId: number, patch: Partial<Scene>) {
    try {
      const updated = await patchScene(project.id, sceneId, patch);
      setError(null);
      setScenes((prev) => prev.map((scene) => (scene.id === sceneId ? updated : scene)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to update scene');
    }
  }

  async function approveScript() {
    setError(null);
    setPending(true);
    try {
      const response = await fetch(`/api/projects/${project.id}/approve-script`, { method: 'POST' });
      const body = await response.json();
      if (response.status === 207) {
        const failed = (body.outcomes as { sceneId: number; ok: boolean; failureReason?: string }[]).filter(
          (o) => !o.ok
        );
        setError(
          `${failed.length} scene(s) failed narration: ${failed
            .map((o) => `scene ${o.sceneId} (${o.failureReason})`)
            .join('; ')}`
        );
        return;
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to approve script');
    } finally {
      setPending(false);
    }
  }

  async function approveVoice() {
    setError(null);
    setPending(true);
    try {
      const response = await fetch(`/api/projects/${project.id}/approve-voice`, { method: 'POST' });
      if (!response.ok) {
        const body = await response.json();
        setError(body.error ?? 'failed to approve voice');
        return;
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to approve voice');
    } finally {
      setPending(false);
    }
  }

  const totalSeconds = compositionDurationInFrames(scenes) / FPS;

  return (
    <main style={{ padding: 32 }}>
      <h1>{project.title}</h1>
      <p>Status: {project.status}</p>
      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {(project.status === 'script_review' || project.status === 'draft') && (
        <section>
          <p>
            Total duration: {formatDuration(totalSeconds)} (target 10:00-14:00)
          </p>
          {scenes.map((scene) => (
            <SceneEditor key={scene.id} scene={scene} onChange={(patch) => updateSceneField(scene.id, patch)} />
          ))}
          <button onClick={approveScript} disabled={pending}>
            {pending ? 'Generating narration...' : 'Approve script'}
          </button>
        </section>
      )}

      {project.status === 'voice_review' && (
        <section>
          {scenes.map((scene) => (
            <div key={scene.id} style={{ marginBottom: 16 }}>
              <SceneEditor scene={scene} onChange={(patch) => updateSceneField(scene.id, patch)} />
              {scene.audioFilePath && <audio controls src={`/api/projects/${project.id}/scenes/${scene.id}/audio`} />}
              <label>
                <input
                  type="checkbox"
                  checked={scene.approved}
                  onChange={(e) => updateSceneField(scene.id, { approved: e.target.checked })}
                />
                Approved
              </label>
            </div>
          ))}
          <button onClick={approveVoice} disabled={pending}>
            {pending ? 'Starting render...' : 'Approve & render'}
          </button>
        </section>
      )}

      {project.status === 'rendering' && (
        <section>
          <p>Rendering... (status: {renderJob?.status ?? 'queued'})</p>
        </section>
      )}

      {project.status === 'done' && (
        <section>
          <p>Done!</p>
          <a href={`/api/projects/${project.id}/output`}>Download mp4</a>
        </section>
      )}

      {renderJob?.status === 'failed' && (
        <section>
          <p style={{ color: 'crimson' }}>Render failed: {renderJob.failureReason}</p>
        </section>
      )}
    </main>
  );
}

function SceneEditor({ scene, onChange }: { scene: Scene; onChange: (patch: Partial<Scene>) => void }) {
  return (
    <div style={{ border: '1px solid #ccc', padding: 8, marginBottom: 8 }}>
      <textarea
        defaultValue={scene.narrationText}
        onBlur={(e) => onChange({ narrationText: e.target.value })}
        style={{ width: '100%' }}
      />
      <select defaultValue={scene.poseTag} onChange={(e) => onChange({ poseTag: e.target.value as Scene['poseTag'] })}>
        {POSE_TAGS.map((tag) => (
          <option key={tag} value={tag}>
            {tag}
          </option>
        ))}
      </select>
      <select
        defaultValue={scene.backgroundTag}
        onChange={(e) => onChange({ backgroundTag: e.target.value as Scene['backgroundTag'] })}
      >
        {BACKGROUND_TAGS.map((tag) => (
          <option key={tag} value={tag}>
            {tag}
          </option>
        ))}
      </select>
      <select
        defaultValue={scene.sceneTag}
        onChange={(e) => onChange({ sceneTag: e.target.value as Scene['sceneTag'] })}
      >
        {SCENE_TAGS.map((tag) => (
          <option key={tag} value={tag}>
            {tag}
          </option>
        ))}
      </select>
    </div>
  );
}
