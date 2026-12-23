// Trying a program (#today=<program>&try=1): its day as it will look and work, any day of the week, with nothing kept.
import type { ProgramView } from '../../shared/api.ts';

/** A copy of a program for a trial: every chosen exercise is done that day, with no box checked yet. The other days'
 *  check-offs stay, for the loads used before. */
export const trialOf = (p: ProgramView, today: string): ProgramView => ({
  ...p,
  days: [0, 1, 2, 3, 4, 5, 6],
  items: p.items.map(it => ({ ...it, days: null })),
  checks: p.checks.filter(c => c.day !== today),
});
