import { db } from '../db';
import { createJobRunner } from './jobRunner';
import { renderLongForm } from './renderLongForm';

export const renderJobRunner = createJobRunner(db, renderLongForm);
