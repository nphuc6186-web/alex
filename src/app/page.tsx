import Link from 'next/link';
import { db } from '@/lib/db';
import { listProjects } from '@/lib/db/projects';
import { NewProjectForm } from './NewProjectForm';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const projects = listProjects(db);

  return (
    <main style={{ padding: 32 }}>
      <h1>Mythology Video Pipeline</h1>
      <NewProjectForm />
      <h2 style={{ marginTop: 32 }}>Projects</h2>
      <ul>
        {projects.map((project) => (
          <li key={project.id}>
            <Link href={`/projects/${project.id}`}>
              {project.title} — {project.status}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
