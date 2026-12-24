// Which of an exercise's pictures the timer shows at each moment. No DOM here, so that it can be tested.
type Frame = { step: number | null; side: 1 | 2 | null };
export type Phase = 'idle' | 'lead' | 'hold' | 'rest' | 'setrest' | 'run' | 'count' | 'done';

/** The pictures of a phase, of those the account sees (picturesFor, in order): the position reached while holding, the
 *  start while getting ready or resting, and the whole movement in turn otherwise. On each side when there are two: the
 *  timer does not know which one is being done. */
export function phaseFrames<T extends Frame>(imgs: T[], phase: Phase): T[] {
  if (!imgs.some(i => i.step)) return imgs;
  const end = phase === 'hold';
  if (!end && phase !== 'lead' && phase !== 'rest' && phase !== 'setrest') return imgs;
  const bySide = new Map<number, T>();
  for (const i of imgs) {
    const had = bySide.get(i.side ?? 1);
    if (!had || (end ? (i.step ?? 0) > (had.step ?? 0) : (i.step ?? 0) < (had.step ?? 0))) bySide.set(i.side ?? 1, i);
  }
  return [...bySide.values()];
}
