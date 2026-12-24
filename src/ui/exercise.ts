// Writing an exercise (#exercise=<id>, or #newexercise=<bank>): its name, position, where it comes from, how it is
// done, its default dosage, a video, and its images. Each image says where it comes from: an image of one's own, or a
// document or site (its title, publisher and address), shown under it everywhere. Images are sent as soon as they are
// chosen (POST /api/images); their source is saved with the exercise, and so is whom each shows (a persona, a step, a side):
// a filter lists only some of them, and the personas without a picture are named. An editor of Pep also confirms, for an external
// image, having the right to make it public (a « Banque Pep » shows only such images). An exercise of a bank shared
// with the account is shown read only.
import type { ExerciseView, ImageSource, ImageView, SessionView } from '../../shared/api.ts';
import {
  AGES,
  DEFAULT_PERSONA,
  DOSAGE_FIELDS,
  GENDERS,
  PERSONAS,
  POSITIONS,
  dosageValue,
  isPersona,
  readSide,
  readStep,
  type DosageField,
  type Persona,
} from '../../shared/rules.ts';
import { formatList, formatNumber } from 'descaps-common/i18n';
import { loadInput, readLoad, unit } from './units.ts';
import { $, $$, app, esc, oops, toast } from './dom.ts';
import { api } from './api.ts';
import { top, footer, fatal, title } from './layout.ts';
import { navLinks, isOffline } from './session.ts';
import { go } from './nav.ts';
import { h, lang, tx, type MessageKey } from './lang.ts';
import { posName, exerciseCard, tagChips, originalNote } from './show.ts';
import { prepareImage } from './images.ts';
import { grip, onSort } from './drag.ts';
import { personasMissing, showsPicture } from './personas.ts';

const LAST_SOURCE = 'pep:last-source';

const personaName = (p: Persona): string => {
  const [gender, age] = p.split('-');
  return `${tx(`persona.${gender}` as MessageKey)} – ${tx(`persona.${age}` as MessageKey)}`;
};
const option = (value: string | number, label: string, on: boolean): string =>
  `<option value="${value}"${on ? ' selected' : ''}>${esc(label)}</option>`;

export async function viewExercise(s: SessionView, id: string | null, bankId: string | null): Promise<void> {
  if (isOffline()) {
    fatal(tx('offline.needed'), navLinks(s, 'banks'));
    return;
  }
  let e: ExerciseView | null = null;
  if (id) {
    try {
      e = await api<ExerciseView>('GET', '/exercises/' + encodeURIComponent(id));
    } catch (err) {
      fatal((err as Error).message, navLinks(s, 'banks'));
      return;
    }
  }
  const bank = e?.bankId ?? bankId!;
  // Shown translated to its owner: the editor shows, and saves, the texts as written.
  const orig = e?.mine !== false ? e?.original : undefined;
  if (e && orig) Object.assign(e, orig.texts);
  if (e && e.mine === false) {
    app.innerHTML =
      top(navLinks(s, 'banks')) +
      `<main class="wrap"><p><a href="#bank=${esc(bank)}">← ${h('exercise.backToBank')}</a></p>${exerciseCard(e)}</main>${footer()}`;
    title(e.name);
    return;
  }
  const images: ImageView[] = e ? e.images.map(i => ({ ...i, source: { ...i.source } })) : [];
  const v = (x: string | null | undefined): string => esc(x ?? '');
  const field = (key: string, label: string, val: string | null | undefined, opts = ''): string =>
    `<label class="f" for="${key}">${label}</label><input type="text" id="${key}" value="${v(val)}" ${opts}>`;
  const area = (key: string, label: string, val: string | null | undefined, max: number): string =>
    `<label class="f" for="${key}">${label}</label><textarea id="${key}" maxlength="${max}">${v(val)}</textarea>`;

  const imageEditor = (img: ImageView, i: number): string => {
    const sr = img.source,
      ext = sr.kind === 'external';
    return `<div class="imged" data-img="${i}" data-key="${i}"><div class="pic"><img class="${img.fit === 'contain' ? 'fit' : ''}" src="${esc(img.url)}" alt=""></div>
      <div class="row"><select data-k="fit" aria-label="${h('exercise.fit')}"><option value="cover"${img.fit === 'cover' ? ' selected' : ''}>${h('exercise.fitCover')}</option><option value="contain"${img.fit === 'contain' ? ' selected' : ''}>${h('exercise.fitContain')}</option></select>
        ${grip(tx('config.move', { what: tx('exercise.image') }))}
        <button type="button" class="ib" data-irm aria-label="${h('exercise.removeImage')}">×</button></div>
      <label class="f">${h('exercise.persona')}</label>
      <select data-k="persona" aria-label="${h('exercise.persona')}">${option('', tx('exercise.personaNone'), !img.persona)}${PERSONAS.map(p => option(p, personaName(p), img.persona === p)).join('')}</select>
      <div class="two" data-who${img.persona ? '' : ' hidden'}>
        <div><label class="f">${h('exercise.step')}</label><select data-k="step" aria-label="${h('exercise.step')}">${option('', tx('exercise.stepNone'), !img.step)}${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => option(n, tx('pic.step', { n }), img.step === n)).join('')}</select></div>
        <div><label class="f">${h('exercise.side')}</label><select data-k="side" aria-label="${h('exercise.side')}">${option('', tx('exercise.sideNone'), !img.side)}${option(1, tx('pic.side1'), img.side === 1)}${option(2, tx('pic.side2'), img.side === 2)}</select></div>
      </div>
      <label class="f">${h('exercise.source')}</label>
      <select data-k="kind"><option value="own"${ext ? '' : ' selected'}>${h('exercise.sourceOwn')}</option><option value="external"${ext ? ' selected' : ''}>${h('exercise.sourceExternal')}</option></select>
      <div data-ext${ext ? '' : ' hidden'}>
        <label class="f">${h('exercise.sourceTitle')}</label><input type="text" data-k="title" maxlength="300" value="${v(sr.title)}">
        <label class="f">${h('exercise.sourcePublisher')}</label><input type="text" data-k="publisher" maxlength="200" value="${v(sr.publisher)}">
        <label class="f">${h('exercise.sourceUrl')}</label><input type="url" data-k="url" maxlength="600" value="${v(sr.url)}" placeholder="https://">
      </div>
      <label class="f">${h('exercise.sourceNote')}</label><input type="text" data-k="note" maxlength="300" value="${v(sr.note)}" placeholder="${h('exercise.sourceNoteHint')}">
      ${s.editor ? `<label class="row mt" data-ext${ext ? '' : ' hidden'} style="gap:8px"><input type="checkbox" data-k="rights" ${img.rightsConfirmed ? 'checked' : ''} style="width:22px;height:22px">${h('exercise.rights')}</label>` : ''}
    </div>`;
  };
  // Which pictures are listed: every one, one gender's, one persona's, or those that show nobody in particular.
  let filter = 'all';
  /** The filter's choices, with how many pictures each has (the account's own persona even with none), and the personas still to picture. */
  const drawWho = (): void => {
    const mine = s.persona ?? DEFAULT_PERSONA;
    const choice = (value: string, label: string): string => {
      const n = images.filter(i => showsPicture(value, i)).length;
      return n || value === filter || value === mine ? option(value, `${label} (${formatNumber(lang(), n)})`, value === filter) : '';
    };
    $('#who').hidden = !images.some(i => i.persona);
    $('#filter').innerHTML =
      choice('all', tx('exercise.filterAll')) +
      GENDERS.map(
        g =>
          choice(g, tx(`persona.${g}`)) +
          AGES.map(a => choice(`${g}-${a}`, personaName(`${g}-${a}`) + (mine === `${g}-${a}` ? ' ★' : ''))).join(''),
      ).join('') +
      choice('none', tx('exercise.filterNone'));
    const missing = personasMissing(images);
    $('#missing').textContent = missing.length ? tx('exercise.missing', { who: formatList(lang(), missing.map(personaName)) }) : '';
  };
  const drawImages = (): void => {
    $('#imgs').innerHTML = images.map(imageEditor).join('') || `<p class="empty">${h('exercise.noImage')}</p>`;
    drawWho();
    applyFilter();
  };
  const applyFilter = (): void => {
    for (const box of $$('#imgs [data-img]')) box.hidden = !showsPicture(filter, images[Number(box.dataset.img)]!);
  };
  // Dragged into a new order (the keys are the old places); saved with the exercise.
  onSort('images', keys => {
    images.splice(0, images.length, ...keys.map(k => images[Number(k)]!));
    drawImages();
  });

  app.innerHTML =
    top(navLinks(s, 'banks')) +
    `<main class="wrap narrow"><p><a href="#bank=${esc(bank)}">← ${h('exercise.backToBank')}</a></p>
    <h1>${e ? esc(e.name) : h('exercise.new')}</h1>${e ? tagChips(e.tags) : ''}${originalNote(orig)}
    <form id="exForm" class="card mt">
      ${field('name', tx('exercise.name'), e?.name, 'maxlength="160" required')}
      <div class="cols"><div><label class="f" for="position">${h('exercise.position')}</label><select id="position">${POSITIONS.map(p => `<option value="${p}"${(e?.position ?? 'other') === p ? ' selected' : ''}>${esc(posName(p))}</option>`).join('')}</select></div>
        <div>${field('source', tx('exercise.sourceLabel'), e?.source, `maxlength="200" placeholder="${tx('exercise.sourceLabelHint')}"`)}</div></div>
      ${area('description', tx('exercise.description'), e?.description, 4000)}
      ${field('warning', tx('exercise.warning'), e?.warning, 'maxlength="600"')}
      ${field('caption', tx('exercise.caption'), e?.caption, 'maxlength="600"')}
      ${field('note', tx('exercise.note'), e?.note, 'maxlength="600"')}
      ${field('videoUrl', tx('exercise.video'), e?.videoUrl, 'maxlength="600" placeholder="https://"')}
      <fieldset><legend>${h('exercise.dosage')}</legend><p class="hint">${h('exercise.dosageHint')}</p>
        <div class="dz">${DOSAGE_FIELDS.map(f =>
          f === 'load'
            ? `<label>${h('config.field.load', { unit: unit() })}<input type="number" inputmode="decimal" min="0" step="any" data-dose="load" value="${loadInput(e?.dosage.load ?? null)}"></label>`
            : `<label>${h(`config.field.${f}` as const)}<input type="number" inputmode="numeric" min="1" data-dose="${f}" value="${e?.dosage[f] ?? ''}"></label>`,
        ).join('')}
          <label>${h('exercise.ratio')}<input type="number" inputmode="numeric" min="10" max="400" id="ratio" value="${e?.ratio ?? ''}" placeholder="100"></label></div>
        <p class="hint">${h('exercise.ratioHint')}</p>
        ${field('doseNote', tx('exercise.doseNote'), e?.doseNote, `maxlength="300" placeholder="${tx('exercise.doseNoteHint')}"`)}
        <label class="row mt" style="gap:8px"><input type="checkbox" id="doseTodo"${e?.doseTodo ? ' checked' : ''} style="width:22px;height:22px">${h('exercise.doseTodo')}</label>
      </fieldset>
      <fieldset><legend>${h('exercise.images')}</legend><p class="hint">${h('exercise.imagesHint')}</p>
        <div id="who" hidden><label class="f" for="filter">${h('exercise.filter')}</label><select id="filter"></select>
          <p class="hint">${h('exercise.personaHint')}</p><p class="hint" id="missing"></p></div>
        <div class="imgs" id="imgs" data-sort="images"></div>
        <label class="btn ghost mt">${h('exercise.addImage')}<input type="file" id="file" accept="image/*" multiple hidden></label>
      </fieldset>
      <p class="err" id="err"></p>
      <div class="row mt"><button class="btn big">${h('common.save')}</button><a class="btn ghost" href="#bank=${esc(bank)}">${h('common.cancel')}</a></div>
    </form>
    ${e ? `<details class="danger"><summary>${h('exercise.delete')}</summary><p class="hint">${h('exercise.deleteHint')}</p><button type="button" class="btn danger" id="del">${h('exercise.deleteNow')}</button></details>` : ''}
  </main>${footer()}`;
  title(e?.name ?? tx('exercise.new'));
  drawImages();

  const lastSource = (): ImageSource => {
    try {
      return { kind: 'own', title: null, publisher: null, url: null, note: null, ...JSON.parse(localStorage.getItem(LAST_SOURCE) || '{}') };
    } catch {
      return { kind: 'own', title: null, publisher: null, url: null, note: null };
    }
  };
  $<HTMLInputElement>('#file').addEventListener('change', async ev => {
    const input = ev.target as HTMLInputElement;
    for (const file of [...(input.files || [])]) {
      try {
        const data = await prepareImage(file);
        // A new image takes the source of the last one written: often the same document.
        const source = { ...lastSource(), note: null };
        const r = await api<{ id: string }>('POST', '/images', { data, fit: file.type === 'image/svg+xml' ? 'contain' : 'cover', source });
        images.push({
          id: r.id,
          url: `/api/images/${r.id}`,
          fit: file.type === 'image/svg+xml' ? 'contain' : 'cover',
          source,
          rightsConfirmed: false,
          // Added while only one persona's pictures are listed: it is one of them.
          persona: isPersona(filter) ? filter : null,
          step: null,
          side: null,
        });
        drawImages();
      } catch (err) {
        oops(err);
      }
    }
    input.value = '';
  });
  app.oninput = app.onchange = ev => {
    const t = ev.target as HTMLInputElement | HTMLSelectElement;
    if (t.id === 'filter') {
      filter = t.value;
      applyFilter();
      return;
    }
    const box = t.closest<HTMLElement>('[data-img]'),
      k = t.dataset.k;
    if (!box || !k) return;
    const img = images[Number(box.dataset.img)]!;
    if (k === 'fit') {
      img.fit = t.value === 'contain' ? 'contain' : 'cover';
      box.querySelector('.pic img')!.className = img.fit === 'contain' ? 'fit' : '';
      return;
    }
    // Relabelled, a picture stays listed until the filter is changed.
    if (k === 'persona' || k === 'step' || k === 'side') {
      if (k === 'persona') img.persona = isPersona(t.value) ? t.value : null;
      if (k === 'step') img.step = readStep(Number(t.value));
      if (k === 'side') img.side = readSide(Number(t.value));
      box.querySelector<HTMLElement>('[data-who]')!.hidden = !img.persona;
      drawWho();
      return;
    }
    if (k === 'kind') {
      img.source.kind = t.value === 'external' ? 'external' : 'own';
      for (const x of box.querySelectorAll<HTMLElement>('[data-ext]')) x.hidden = img.source.kind !== 'external';
      return;
    }
    if (k === 'rights') {
      img.rightsConfirmed = (t as HTMLInputElement).checked;
      return;
    }
    (img.source as unknown as Record<string, string | null>)[k] = t.value.trim() || null;
  };
  app.onclick = async ev => {
    const t = ev.target as HTMLElement,
      box = t.closest<HTMLElement>('[data-img]');
    if (box && t.closest('[data-irm]')) {
      images.splice(Number(box.dataset.img), 1);
      drawImages();
      return;
    }
    if (t.id === 'del' && e) {
      if (!confirm(tx('exercise.deleteConfirm', { name: e.name }))) return;
      try {
        await api('DELETE', '/exercises/' + encodeURIComponent(e.id));
        toast(tx('exercise.deleted'));
        go('bank=' + bank);
      } catch (err) {
        oops(err);
      }
    }
  };
  $('#exForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    const val = (k: string): string | null => $<HTMLInputElement>('#' + k).value.trim() || null;
    const dosage = Object.fromEntries(
      DOSAGE_FIELDS.map(f => [
        f,
        f === 'load'
          ? readLoad($<HTMLInputElement>('[data-dose="load"]').value)
          : dosageValue(f, $<HTMLInputElement>(`[data-dose="${f}"]`).value),
      ]),
    ) as Record<DosageField, number | null>;
    const body = {
      name: val('name'),
      position: $<HTMLSelectElement>('#position').value,
      source: val('source'),
      description: val('description'),
      warning: val('warning'),
      caption: val('caption'),
      note: val('note'),
      videoUrl: val('videoUrl'),
      doseNote: val('doseNote'),
      doseTodo: $<HTMLInputElement>('#doseTodo').checked,
      ...dosage,
      ratio: $<HTMLInputElement>('#ratio').value || null,
      images: images.map(i => i.id),
    };
    try {
      // The images' sources first: they are shown with the exercise.
      for (const img of images)
        await api('PUT', '/images/' + encodeURIComponent(img.id), {
          fit: img.fit,
          source: img.source,
          persona: img.persona,
          step: img.step,
          side: img.side,
          ...(s.editor && img.source.kind === 'external' ? { confirmRights: !!img.rightsConfirmed } : {}),
        });
      const ext = images.filter(i => i.source.kind === 'external').pop();
      if (ext)
        try {
          localStorage.setItem(LAST_SOURCE, JSON.stringify({ ...ext.source, note: null }));
        } catch {}
      if (e) await api('PUT', '/exercises/' + encodeURIComponent(e.id), body);
      else await api('POST', `/banks/${encodeURIComponent(bank)}/exercises`, body);
      toast(tx('common.saved'));
      go('bank=' + bank);
    } catch (err) {
      $('#err').textContent = (err as Error).message;
    }
  });
}
