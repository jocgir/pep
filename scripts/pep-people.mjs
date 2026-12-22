// The personas the pictures are drawn with (src/ui/show.ts shows the one an account chose): who each is and what they wear,
// for the local image model, in English. Shared by scripts/pep-banks.mjs and scripts/station-kit.mjs.
// The people drawn (the « personas »): each exercise is drawn once for each, every one always in the same clothes and
// colours, so a person looks the same in every picture of every bank. Fitted clothes, so joints and limbs read well;
// no logos, no text. The ids are Pep's (shared/rules.ts PERSONAS).
export const PEOPLE = {
  'woman-young': {
    who: 'a fit young Black woman in her twenties with curly hair tied up in a puff, wearing a fitted coral tank top and charcoal leggings, barefoot',
    her: 'her',
  },
  'woman-adult': {
    who: 'a fit woman in her forties with shoulder-length auburn hair, wearing a fitted teal t-shirt and navy leggings, barefoot',
    her: 'her',
  },
  'woman-senior': {
    who: 'an older South Asian woman in her seventies with white hair in a low bun, wearing a fitted lavender long-sleeve top, soft grey straight yoga pants and light grey sneakers',
    her: 'her',
  },
  'man-young': {
    who: 'a fit young East Asian man in his twenties with short black hair, wearing a fitted royal blue t-shirt and black jogger pants, barefoot',
    her: 'his',
  },
  'man-adult': {
    who: 'a fit man in his forties with short dark brown hair and a short trimmed beard, wearing a fitted forest green t-shirt and dark grey jogger pants, barefoot',
    her: 'his',
  },
  'man-senior': {
    who: 'an older Black man in his seventies with short white hair and a white moustache, wearing a fitted light blue long-sleeve shirt, beige comfortable trousers and white sneakers',
    her: 'his',
  },
  'neutral-young': {
    who: 'a fit young androgynous person in their twenties, neither clearly male nor female, with soft facial features and a chin-length straight black bob, slim build, wearing a fitted mint green t-shirt and black jogger pants, barefoot',
    her: 'their',
  },
  'neutral-adult': {
    who: 'a fit androgynous Latino person in their forties, neither clearly male nor female, with soft facial features and chin-length wavy dark hair, no beard, wearing a fitted mustard yellow t-shirt and navy jogger pants, barefoot',
    her: 'their',
  },
  'neutral-senior': {
    who: 'an older androgynous person in their seventies, neither clearly male nor female, with soft facial features, short silver hair and round glasses, wearing a fitted terracotta long-sleeve top, grey comfortable trousers and grey sneakers',
    her: 'their',
  },
};
