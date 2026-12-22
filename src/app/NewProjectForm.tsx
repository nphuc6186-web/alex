'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function NewProjectForm() {
  const router = useRouter();
  const [ideaText, setIdeaText] = useState('');
  const [mythologicalFigure, setMythologicalFigure] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ideaText, mythologicalFigure }),
      });

      if (!response.ok) {
        const body = await response.json();
        setError(body.error ?? 'failed to create project');
        return;
      }

      const body = await response.json();
      router.push(`/projects/${body.project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to create project');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 480 }}>
      <label>
        Mythological figure
        <input value={mythologicalFigure} onChange={(e) => setMythologicalFigure(e.target.value)} required />
      </label>
      <label>
        Idea
        <textarea
          value={ideaText}
          onChange={(e) => setIdeaText(e.target.value)}
          placeholder="Odin losing his eye for wisdom"
          required
        />
      </label>
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      <button type="submit" disabled={submitting}>
        {submitting ? 'Generating script...' : 'Create project'}
      </button>
    </form>
  );
}
