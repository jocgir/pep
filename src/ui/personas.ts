// The pictures of an exercise by persona, for its editor: which ones a filter shows, and which personas have none. No DOM
// here, so that it can be tested.
import { PERSONAS, pictureKey, type Persona } from '../../shared/rules.ts';

type Pictured = { persona: Persona | null; step: number | null; side: 1 | 2 | null };

/** A filter's value: every picture, those without a persona, those of a gender (« woman ») or of one persona. */
export const showsPicture = (filter: string, i: Pictured): boolean =>
  filter === 'all' || (filter === 'none' ? !i.persona : i.persona === filter || !!i.persona?.startsWith(filter + '-'));

/** The personas that lack a picture the others have: none at all, or not each step and side. Empty when no picture shows
 *  a persona: the exercise has none to complete. */
export function personasMissing(images: Pictured[]): Persona[] {
  const shown = images.filter(i => i.persona),
    has = new Set(shown.map(pictureKey)),
    places = shown.map(i => ({ step: i.step, side: i.side }));
  return places.length ? PERSONAS.filter(persona => places.some(p => !has.has(pictureKey({ persona, ...p })))) : [];
}
