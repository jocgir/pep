// Loads as the person reads them: in kilograms or pounds (their choice under « My account », else their language's
// region), to the half unit. Stored in grams (shared/rules.ts).
import { formatNumber } from 'descaps-common/i18n';
import { fromUnit, inUnit, resistance, unitOf, type LoadUnit } from '../../shared/rules.ts';
import type { Check } from '../../shared/api.ts';
import { lang, tx } from './lang.ts';

let chosen: LoadUnit | null = null;
/** The account's choice (null: by language), from the session. */
export const wantUnit = (u: LoadUnit | null): void => {
  chosen = u;
};
/** The unit loads are shown and typed in. */
export const unit = (): LoadUnit => chosen ?? unitOf(navigator.language);
/** What + and − change a load by, in grams: 2.5 kg, or 5 lb. */
export const loadStep = (): number => fromUnit(unit() === 'kg' ? 2.5 : 5, unit())!;
/** A load as a number in the unit (an input's value), or ''. */
export const loadInput = (grams: number | null): string => (grams == null ? '' : String(inUnit(grams, unit())));
/** A load typed in the unit, in grams. */
export const readLoad = (raw: string): number | null => fromUnit(raw, unit());
/** « 22,5 kg », « 50 lb ». */
export const loadText = (grams: number): string => tx(`unit.${unit()}`, { n: formatNumber(lang(), inUnit(grams, unit())) });
/** The resistance really felt on a machine with a ratio, when it differs from the load set: « 45 lb ». */
export const feltText = (grams: number, ratio: number | null): string | null =>
  ratio && ratio !== 100 ? loadText(resistance(grams, ratio)) : null;

/** The loads used for an item, from its check-offs: for each day, the heaviest, latest first. */
export function itemLoads(checks: Check[], item: string): { day: string; load: number }[] {
  const by = new Map<string, number>();
  for (const c of checks) if (c.item === item && c.done && c.load) by.set(c.day, Math.max(by.get(c.day) ?? 0, c.load));
  return [...by].sort((a, b) => b[0].localeCompare(a[0])).map(([day, load]) => ({ day, load }));
}
