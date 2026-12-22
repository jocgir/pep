// Importing a bank file (#import): a JSON file (format pep-bank/1) with a bank, its exercises, their images (each with
// its source) and maybe a program. The page shows what it holds, then sends each image (POST /api/images), then the
// bank with the images' ids (POST /api/import), and opens the program (or the bank). Importing the same file twice
// opens what the first import made.
import type { BankFile, ImageInput, Imported, SessionView } from '../../shared/api.ts';
import { $, app, esc, oops, toast } from './dom.ts';
import { api } from './api.ts';
import { top, footer, fatal, title } from './layout.ts';
import { navLinks, isOffline } from './session.ts';
import { go } from './nav.ts';
import { patiently } from './retry.ts';
import { h, tx } from './lang.ts';
import { pictureKey } from '../../shared/rules.ts';

/** The SHA-256 of a data URL's bytes, in hex (as the server reckons it). */
async function sha256(data: string): Promise<string> {
  const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1).replace(/\s/g, '')), c => c.charCodeAt(0));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Sends an image and gives its id. One refused by a busy server is sent again: a copy too many is harmless, as the server
 *  removes the images no exercise shows. */
const sendImage = async (img: ImageInput): Promise<string> => (await patiently(() => api<{ id: string }>('POST', '/images', img))).id;

export function viewImport(s: SessionView): void {
  if (isOffline()) {
    fatal(tx('offline.needed'), navLinks(s, 'banks'));
    return;
  }
  app.innerHTML =
    top(navLinks(s, 'banks')) +
    `<main class="wrap narrow"><h1>${h('import.title')}</h1><p class="hint">${h('import.intro')}</p>
    <div class="card mt"><label class="btn">${h('import.pick')}<input type="file" id="file" accept="application/json,.json" hidden></label>
    <div id="what"></div></div></main>${footer()}`;
  title(tx('import.title'));
  $<HTMLInputElement>('#file').addEventListener('change', async ev => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    let f: BankFile;
    try {
      f = JSON.parse(await file.text());
      if (f.format !== 'pep-bank/1' || !Array.isArray(f.exercises) || !f.bank?.name) throw new Error();
    } catch {
      $('#what').innerHTML = `<p class="err">${h('import.bad')}</p>`;
      return;
    }
    const imgs = f.exercises.reduce((n, e) => n + (e.images?.length ?? 0), 0);
    const ext = f.exercises
      .flatMap(e => e.images ?? [])
      .filter(i => typeof i === 'object' && (i as ImageInput).source?.kind === 'external').length;
    $('#what').innerHTML =
      `<h2 class="mt">${esc(f.bank.name)}</h2>${f.bank.description ? `<p class="hint">${esc(f.bank.description)}</p>` : ''}
      <p>${h('import.holds', { exercises: f.exercises.length, images: imgs, program: f.program ? 'yes' : 'no' })}</p>
      ${ext ? `<p class="hint">${h('import.sources', { n: ext })}</p>` : ''}
      <button type="button" class="btn big mt" id="go">${h('import.go')}</button><progress id="bar" value="0" max="${imgs + 1}" hidden></progress>`;
    $('#go').addEventListener('click', async () => {
      const btn = $<HTMLButtonElement>('#go'),
        bar = $<HTMLProgressElement>('#bar');
      btn.disabled = true;
      bar.value = 0;
      bar.hidden = false;
      try {
        // Imported already? Then only what the bank lacks is sent: the server brings the file's tags to it, and says which of
        // its pictures drawn once per person (a woman, a man; maybe a step of a sequence, a side) its exercises lack or have
        // in another version (told by each picture's hash); those are sent, then put on them, and those the file no longer
        // has are taken away.
        const pictures = async (
          e: (typeof f.exercises)[number],
        ): Promise<{ persona: string; step: number | null; side: number | null; hash: string }[]> =>
          Promise.all(
            (e.images ?? [])
              .flatMap(i => (typeof i === 'object' && i.persona ? [i] : []))
              .map(async i => ({ persona: i.persona!, step: i.step ?? null, side: i.side ?? null, hash: await sha256(i.data) })),
          );
        const asked = await Promise.all(f.exercises.map(async e => ({ ...e, images: [], pictures: await pictures(e) })));
        const had = await api<Imported>('POST', '/import', { ...f, onlyIfImported: true, exercises: asked });
        if (had.bank) {
          let pictured = 0;
          if (asked.some(e => e.pictures.length)) {
            const addImages: Record<string, string[]> = {};
            for (const e of f.exercises) {
              const lack = e.extKey ? had.missing?.[e.extKey] : undefined;
              if (!lack || !e.extKey) continue;
              for (const img of e.images ?? []) {
                if (typeof img !== 'object' || !img.persona || !lack.includes(pictureKey(img))) continue;
                (addImages[e.extKey] ??= []).push(await sendImage(img));
                bar.value++;
              }
            }
            pictured = (await api<Imported>('POST', '/import', { ...f, onlyIfImported: true, exercises: asked, addImages })).pictured ?? 0;
          }
          toast(
            [had.tagged ? tx('import.tagged', { n: had.tagged }) : '', pictured ? tx('import.pictured', { n: pictured }) : '']
              .filter(Boolean)
              .join(' ') || tx('import.existing'),
          );
          go(had.program ? 'today=' + had.program : 'bank=' + had.bank);
          return;
        }
        const exercises = [];
        for (const e of f.exercises) {
          const ids: string[] = [];
          for (const img of e.images ?? []) {
            if (typeof img === 'string') continue;
            ids.push(await sendImage(img));
            bar.value++;
          }
          exercises.push({ ...e, images: ids });
        }
        const r = await api<Imported>('POST', '/import', { ...f, exercises });
        bar.value = bar.max;
        toast(r.existing ? tx('import.existing') : tx('import.done'));
        go(r.program ? 'today=' + r.program : 'bank=' + r.bank);
      } catch (err) {
        oops(err);
        btn.disabled = false;
      }
    });
  });
}
