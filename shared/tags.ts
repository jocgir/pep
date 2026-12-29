// What an exercise works: a fixed vocabulary, so programs can later be balanced and rotated (which muscles were worked
// yesterday, what to avoid with a sore knee). Each value is a key of the UI catalogs: tag.<group>.<value>
// (tag.muscle.quads → « Quadriceps »). Exercises of a bank file carry their tags; there is no tagging screen yet.

export const REGIONS = ['upper', 'core', 'lower', 'full'] as const;
export const MUSCLES = [
  'neck',
  'chest',
  'upperBack',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lowerBack',
  'glutes',
  'hipFlexors',
  'adductors',
  'abductors',
  'quads',
  'hamstrings',
  'calves',
  'tibialis',
] as const;
export const JOINTS = ['neck', 'shoulder', 'elbow', 'wrist', 'spine', 'hip', 'knee', 'ankle'] as const;
export const TYPES = ['strength', 'mobility', 'stretch', 'balance', 'cardio', 'breathing'] as const;
/** What it needs: nothing, or things found at home, or a machine (a pulley, a home gym with several stations). */
export const EQUIPMENT = [
  'none',
  'mat',
  'chair',
  'wall',
  'band',
  'dumbbells',
  'kettlebell',
  'bench',
  'pullUpBar',
  'cable',
  'homeGym',
] as const;
export const PATTERNS = ['push', 'pull', 'squat', 'hinge', 'lunge', 'rotation', 'antiRotation', 'gait'] as const;

export type Region = (typeof REGIONS)[number];
export type Muscle = (typeof MUSCLES)[number];
export type Joint = (typeof JOINTS)[number];
export type ExerciseType = (typeof TYPES)[number];
export type Pattern = (typeof PATTERNS)[number];
export type Equipment = (typeof EQUIPMENT)[number];

/** An exercise's tags. Muscles: mainly worked (primary), and helping (secondary). */
export interface ExerciseTags {
  regions: Region[];
  primary: Muscle[];
  secondary: Muscle[];
  joints: Joint[];
  types: ExerciseType[];
  patterns: Pattern[];
  equipment: Equipment[];
}
export const TAG_GROUPS = {
  regions: REGIONS,
  primary: MUSCLES,
  secondary: MUSCLES,
  joints: JOINTS,
  types: TYPES,
  patterns: PATTERNS,
  equipment: EQUIPMENT,
} as const;
/** The catalog prefix of each group's values (primary and secondary muscles share theirs). */
export const TAG_KEY = {
  regions: 'region',
  primary: 'muscle',
  secondary: 'muscle',
  joints: 'joint',
  types: 'type',
  patterns: 'pattern',
  equipment: 'equipment',
} as const;

/** A load can be asked for this exercise: strength work, or one without a type (written by hand); not a stretch. */
export const takesLoad = (t: ExerciseTags | null | undefined): boolean => !t?.types.length || t.types.includes('strength');

/** Tags from untrusted input: known values only, each once (a muscle primary wins over secondary). Null when empty. */
export function readTags(raw: unknown): ExerciseTags | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const pick = <T extends string>(k: string, allowed: readonly T[]): T[] =>
    Array.isArray(o[k]) ? [...new Set((o[k] as unknown[]).filter((x): x is T => (allowed as readonly unknown[]).includes(x)))] : [];
  const primary = pick('primary', MUSCLES);
  const t: ExerciseTags = {
    regions: pick('regions', REGIONS),
    primary,
    secondary: pick('secondary', MUSCLES).filter(m => !primary.includes(m)),
    joints: pick('joints', JOINTS),
    types: pick('types', TYPES),
    patterns: pick('patterns', PATTERNS),
    equipment: pick('equipment', EQUIPMENT),
  };
  return Object.values(t).some(v => v.length) ? t : null;
}
