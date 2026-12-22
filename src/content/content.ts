/**
 * The shipped academy content: every JSON file under content/, bundled at
 * build time (no network) and validated once. Adding a lesson is adding a file.
 */
import { buildAcademy, type Academy } from './academy';
import type { Validated } from './schema';
import courseFile from '../../content/course-academy.json';
import glossaryFile from '../../content/glossary-terms.json';
import { IMPLEMENTED_LABS } from '../features/academy/labs/LabBlock';
import { PLAYABLE_SCENARIO_IDS } from '../features/play/modes';

const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const byName = (files: Record<string, unknown>) => Object.fromEntries(Object.entries(files).map(([path, mod]) => [fileName(path), (mod as { default: unknown }).default]));

const lessons = byName(import.meta.glob('../../content/lessons/*.json', { eager: true }));
const questions = byName(import.meta.glob('../../content/questions/*.json', { eager: true }));

export const SHIPPED_ACADEMY: Validated<Academy> = buildAcademy({ course: courseFile, glossary: glossaryFile, lessons, questions }, PLAYABLE_SCENARIO_IDS, IMPLEMENTED_LABS);
