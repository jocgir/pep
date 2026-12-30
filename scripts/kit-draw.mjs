// Draws a bank's kit with Draw Things on this Mac, through its local API server (Settings → API Server, HTTP, localhost):
// for each job of the kit's jobs.json (an exercise's drawing, a person, a prompt), a few tries, saved in <kit>/essais/.
// An image already there is not drawn again, so the run can stop and start over.
//   node scripts/kit-draw.mjs kit/dos                  → every job, 2 tries each
//   node scripts/kit-draw.mjs kit/dos --only 03-pont   → only the jobs of that exercise
//   node scripts/kit-draw.mjs kit/dos --tries 3 --strength 1
//   node scripts/kit-draw.mjs kit/dos --person homme-50 --api http://192.168.1.20:7860   → one person, on another Mac
//   --api http://192.168.1.21:7860,http://192.168.1.20:7860   → the same Mac at two addresses: the first is preferred
// The drawing goes as the starting image; with FLUX.3 [klein], Draw Things takes it as the reference to redraw.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const dir = args[0];
const opt = (name, dflt) => {
  const i = args.indexOf('--' + name);
  return i > 0 ? args[i + 1] : dflt;
};
const APIS = opt('api', 'http://127.0.0.1:7860').split(',');
const tries = Number(opt('tries', 2)),
  strength = Number(opt('strength', 1)),
  only = opt('only', null),
  person = opt('person', null);
if (!dir || !existsSync(join(dir, 'jobs.json')))
  throw new Error('usage: node scripts/kit-draw.mjs <kit folder with jobs.json> [--only NN-exercise,… (prefixes)] [--tries N]');

const jobs = JSON.parse(readFileSync(join(dir, 'jobs.json'), 'utf8')).filter(
  j => (!only || only.split(',').some(o => j.exercise.startsWith(o))) && (!person || j.person === person),
);
const out = join(dir, 'essais');
mkdirSync(out, { recursive: true });
console.log(`${jobs.length} jobs × ${tries} tries → ${out}`);

// A network outage (the router restarting, the drawing Mac changing networks) is waited out: the request is sent again
// every 30 s for up to 15 minutes before the run stops. An HTTP error from Draw Things itself is not retried.
// With several addresses, the next one is tried at once, and the first is tried again every 10 minutes.
const RETRY_MS = 30_000,
  OUTAGE_MS = 15 * 60_000,
  PREFER_MS = 10 * 60_000;
let at = 0,
  moved = 0,
  failed = 0;
const draw = async (body, file) => {
  const since = Date.now();
  if (at && Date.now() - moved > PREFER_MS) at = 0;
  for (;;) {
    try {
      const res = await fetch(APIS[at] + '/sdapi/v1/img2img', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      failed = 0;
      return res;
    } catch (e) {
      if (++failed % APIS.length) {
        const from = APIS[at];
        at = (at + 1) % APIS.length;
        moved = Date.now();
        console.log(`${new Date().toLocaleTimeString()} ${from}: ${e.cause?.code ?? e.message}, trying ${APIS[at]}`);
        continue;
      }
      if (Date.now() - since > OUTAGE_MS) {
        rmSync(file + '.part', { force: true });
        throw e;
      }
      console.log(`${new Date().toLocaleTimeString()} network error (${e.cause?.code ?? e.message}), retrying in 30 s`);
      await new Promise(r => setTimeout(r, RETRY_MS));
    }
  }
};

for (const j of jobs) {
  for (let k = 1; k <= tries; k++) {
    const file = join(out, `${j.exercise}-${j.person}-${k}.png`);
    if (existsSync(file) || existsSync(file + '.part')) continue;
    writeFileSync(file + '.part', '');
    const t0 = Date.now();
    const res = await draw(
      JSON.stringify({
        prompt: j.prompt,
        negative_prompt: '',
        init_images: [readFileSync(join(dir, j.image)).toString('base64')],
        denoising_strength: strength,
        width: 1024,
        height: 1024,
        steps: 16,
        cfg_scale: 1,
        // A job with a seed starts from the same noise as the exercise's other steps, so the person keeps their size.
        seed: j.seed ? j.seed + k : -1,
        batch_size: 1,
      }),
      file,
    );
    if (!res.ok) {
      rmSync(file + '.part');
      throw new Error(`${j.exercise} ${j.person}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
    }
    const body = await res.json();
    const img = body.images?.[0];
    if (!img) throw new Error(`${j.exercise} ${j.person}: no image in the answer (${Object.keys(body).join(', ')})`);
    writeFileSync(file, Buffer.from(img, 'base64'));
    rmSync(file + '.part');
    console.log(`${j.exercise} ${j.person} #${k}: ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}
console.log('done');
