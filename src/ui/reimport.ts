// Importing again a bank the account already has: what the page asks of the server, and in what order. The pictures of a
// whole bank weigh megabytes, more than the server can compare in one request; so they go one exercise at a time, and an
// import cut short keeps what it did. No DOM here, so that it can be tested.
import type { BankFile, ImageInput, Imported } from '../../shared/api.ts';
import { pictureKey } from '../../shared/rules.ts';

type Exercise = BankFile['exercises'][number];
export interface Reimport {
  /** POST /api/import. Every request made here can be sent twice without harm. */
  ask: (body: unknown) => Promise<Imported>;
  /** Sends an image and gives its id. */
  sendImage: (img: ImageInput) => Promise<string>;
  /** The SHA-256 of a data URL's bytes, in hex. */
  hash: (data: string) => Promise<string>;
  /** Called after each image sent. */
  sent: () => void;
}

/** Brings a file's tags and its pictures drawn once per person to the bank imported before; `bank` is null when there is
 *  none, and nothing was changed then. */
export async function reimport(f: BankFile, { ask, sendImage, hash, sent }: Reimport): Promise<Imported> {
  const drawn = (e: Exercise): ImageInput[] => (e.images ?? []).flatMap(i => (typeof i === 'object' && i.persona ? [i] : []));
  const request = (exercises: unknown[], more = {}) => ({ ...f, onlyIfImported: true, exercises, ...more });
  // The exercises without such pictures only bring their tags: all at once.
  const first = await ask(request(f.exercises.filter(e => !drawn(e).length).map(e => ({ ...e, images: [] }))));
  if (!first.bank) return first;
  let tagged = first.tagged ?? 0,
    pictured = 0;
  for (const e of f.exercises) {
    const imgs = drawn(e);
    if (!imgs.length || !e.extKey) continue;
    const pictures = await Promise.all(
      imgs.map(async i => ({ persona: i.persona, step: i.step ?? null, side: i.side ?? null, hash: await hash(i.data) })),
    );
    const asked = { ...e, images: [], pictures };
    const had = await ask(request([asked]));
    tagged += had.tagged ?? 0;
    const lack = had.missing?.[e.extKey] ?? [],
      ids: string[] = [];
    for (const img of imgs) {
      if (!lack.includes(pictureKey(img))) continue;
      ids.push(await sendImage(img));
      sent();
    }
    // Asked even with nothing to add: the pictures the file no longer has leave the exercise.
    pictured += (await ask(request([asked], { addImages: { [e.extKey]: ids } }))).pictured ?? 0;
  }
  return { ...first, tagged, pictured };
}
