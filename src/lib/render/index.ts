import { db } from '../db';
import { createJobRunner, recoverInterruptedJobs } from './jobRunner';
import { renderLongForm } from './renderLongForm';

recoverInterruptedJobs(db);

export const renderJobRunner = createJobRunner(db, renderLongForm);
