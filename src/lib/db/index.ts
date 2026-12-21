import fs from 'node:fs';
import path from 'node:path';
import { createDb } from './createDb';

const dbPath = process.env.DB_PATH ?? 'data/app.db';
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = createDb(dbPath);
