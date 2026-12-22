import type Database from 'better-sqlite3';
import type { Scene } from './types';

type NewScene = Omit<
  Scene,
  'id' | 'projectId' | 'audioFilePath' | 'audioDurationSec' | 'wordTimestamps' | 'approved'
>;
type ScenePatch = Partial<
  Pick<
    Scene,
    | 'narrationText'
    | 'poseTag'
    | 'backgroundTag'
    | 'sceneTag'
    | 'approved'
    | 'audioFilePath'
    | 'audioDurationSec'
    | 'wordTimestamps'
  >
>;

interface SceneRow {
  id: number;
  projectId: number;
  order: number;
  narrationText: string;
  poseTag: Scene['poseTag'];
  backgroundTag: Scene['backgroundTag'];
  sceneTag: Scene['sceneTag'];
  estimatedDurationSec: number;
  audioFilePath: string | null;
  audioDurationSec: number | null;
  wordTimestamps: string | null;
  approved: number;
}

function rowToScene(row: SceneRow): Scene {
  return {
    ...row,
    wordTimestamps: row.wordTimestamps ? JSON.parse(row.wordTimestamps) : null,
    approved: Boolean(row.approved),
  };
}

export function insertScenes(db: Database.Database, projectId: number, scenes: NewScene[]): Scene[] {
  const insert = db.prepare(
    `INSERT INTO scenes ("order", narrationText, poseTag, backgroundTag, sceneTag, estimatedDurationSec, projectId)
     VALUES (@order, @narrationText, @poseTag, @backgroundTag, @sceneTag, @estimatedDurationSec, @projectId)`
  );

  const ids: number[] = [];
  const insertAll = db.transaction((rows: NewScene[]) => {
    for (const scene of rows) {
      const result = insert.run({ ...scene, projectId });
      ids.push(Number(result.lastInsertRowid));
    }
  });
  insertAll(scenes);

  return ids.map((id) => {
    const scene = getScene(db, id);
    if (!scene) {
      throw new Error(`failed to read back inserted scene ${id}`);
    }
    return scene;
  });
}

export function getScene(db: Database.Database, id: number): Scene | undefined {
  const row = db.prepare('SELECT * FROM scenes WHERE id = ?').get(id) as SceneRow | undefined;
  return row ? rowToScene(row) : undefined;
}

export function getScenesByProject(db: Database.Database, projectId: number): Scene[] {
  const rows = db
    .prepare('SELECT * FROM scenes WHERE projectId = ? ORDER BY "order" ASC')
    .all(projectId) as SceneRow[];
  return rows.map(rowToScene);
}

export function updateScene(db: Database.Database, id: number, patch: ScenePatch): Scene {
  const entries = Object.entries(patch);
  if (entries.length > 0) {
    const assignments = entries.map(([key]) => `"${key}" = @${key}`).join(', ');
    const params: Record<string, unknown> = { id };
    for (const [key, value] of entries) {
      params[key] =
        key === 'wordTimestamps'
          ? value === null
            ? null
            : JSON.stringify(value)
          : key === 'approved'
            ? (value ? 1 : 0)
            : value;
    }
    db.prepare(`UPDATE scenes SET ${assignments} WHERE id = @id`).run(params);
  }

  const scene = getScene(db, id);
  if (!scene) {
    throw new Error(`scene ${id} not found`);
  }
  return scene;
}
