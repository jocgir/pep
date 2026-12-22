// A bank (#bank=<id>). Its owner sees its exercises in order (↑ ↓ to move them), each opening its editor; a new
// exercise; a program made of all its exercises; whom it is shared with; its name and notes; deleting it; and, for an
// editor, publishing it as a « Banque Pep ». Someone it is shared with, or anyone for a Banque Pep, reads it (each
// exercise with its pictures and their source) and may copy it, or start a program of it (a copy, and a program).
import type { BankView, Copied, SessionView } from '../../shared/api.ts';
import { $, app, esc, oops, toast } from './dom.ts';
import { api } from './api.ts';
import { top, footer, fatal, title } from './layout.ts';
import { navLinks, isOffline } from './session.ts';
import { go } from './nav.ts';
import { h, tx } from './lang.ts';
import { posName, thumb, notes, credit, exerciseCard, tagChips, tagFilter, tagValues, applyTagFilter, originalNote } from './show.ts';
import { sharePicker } from './share.ts';
import { grip, onSort } from './drag.ts';

export async function viewBank(s: SessionView, id: string): Promise<void> {
  if (isOffline()) {
    fatal(tx('offline.needed'), navLinks(s, 'banks'));
    return;
  }
  let b: BankView;
  try {
    b = await api<BankView>('GET', '/banks/' + encodeURIComponent(id));
  } catch (e) {
    fatal((e as Error).message, navLinks(s, 'banks'));
    return;
  }
  const path = '/banks/' + encodeURIComponent(b.id);
  if (!b.mine) {
    readOnly(s, b);
    return;
  }

  const draw = (focus?: string): void => {
    const n = b.exercises.length;
    app.innerHTML =
      top(navLinks(s, 'banks')) +
      `<main class="wrap narrow">
      <p><a href="#banks">← ${h('nav.banks')}</a></p>
      <h1>${esc(b.name)}</h1>${credit(b)}${b.official ? `<div class="health-box"><p>${h('health.short')}</p></div>` : ''}${b.description ? `<div class="hint">${notes(b.description)}</div>` : ''}
      <div class="row mt"><a class="btn" href="#newexercise=${esc(b.id)}">${h('bank.newExercise')}</a>${n ? `<button type="button" class="btn ghost" id="mkProgram">${h('bank.makeProgram')}</button>` : ''}</div>
      ${tagFilter('tagf', b.exercises)}
      <div class="grp mt" data-sort="bank">${
        b.exercises
          .map(
            e => `<div class="it" data-key="${esc(e.id)}" data-tags="${esc(tagValues(e.tags).join(' '))}">${grip(tx('config.move', { what: e.name }))}<a class="it" style="flex:1;border:0;padding:0" href="#exercise=${esc(e.id)}">${thumb(e)}<span class="nm"><b>${esc(e.name)}</b><small>${esc(posName(e.position))}${e.source ? ' · ' + esc(e.source) : ''}</small>${tagChips(e.tags, true)}</span></a>
</div>`,
          )
          .join('') || `<p class="empty" style="padding:10px 14px">${h('config.bankEmpty')}</p>`
      }</div>
      <details class="mt"${b.shares.length ? ' open' : ''}><summary>${h('share.title')}${b.shares.length ? ` · ${h('share.count', { n: b.shares.length })}` : ''}</summary>
        <p class="hint">${h('share.bankHint')}</p>${sharePicker('bankShare', b.shares, async shares => {
          await api('PUT', path, { shares });
          b.shares = shares.map(x => ({ ...x, name: '', group: '' }));
        })}</details>
      ${
        s.editor
          ? `<details class="mt"${b.official ? ' open' : ''}><summary>${h('pep.publishTitle')}</summary><p class="hint">${h('pep.publishHint')}</p>
        <label class="row" style="gap:8px"><input type="checkbox" id="official"${b.official ? ' checked' : ''} style="width:22px;height:22px">${h('pep.publish')}</label></details>`
          : ''
      }
      <details class="mt"><summary>${h('bank.edit')}</summary>
        <form id="bankForm">${originalNote(b.original)}<label class="f" for="bname">${h('bank.name')}</label><input type="text" id="bname" maxlength="120" value="${esc(b.original?.texts.name ?? b.name)}" required>
        <label class="f" for="bdesc">${h('bank.notes')}</label><textarea id="bdesc" maxlength="2000">${esc((b.original ? b.original.texts.description : b.description) ?? '')}</textarea>
        <button class="btn mt">${h('common.save')}</button></form></details>
      <details class="danger"><summary>${h('bank.delete')}</summary><p class="hint">${h('bank.deleteHint')}</p><button type="button" class="btn danger" id="del">${h('bank.deleteNow')}</button></details>
    </main>${footer()}`;
    title(b.name);
    if (focus)
      (
        $<HTMLButtonElement>(focus) ?? $<HTMLButtonElement>(focus.replace(/data-d="(-?1)"/, (_, d) => `data-d="${d === '1' ? '-1' : '1'}"`))
      )?.focus();
    $('#bankForm').addEventListener('submit', async e => {
      e.preventDefault();
      const name = $<HTMLInputElement>('#bname').value.trim(),
        description = $<HTMLTextAreaElement>('#bdesc').value.trim() || null;
      try {
        // Unchanged: the translation stays shown. Changed: its translations are gone, the text is shown as written.
        const o = b.original?.texts,
          same = o ? o.name === name && (o.description ?? null) === description : b.name === name && b.description === description;
        await api('PUT', path, { name, description });
        if (!same) {
          b.name = name;
          b.description = description;
          b.original = undefined;
          b.machine = false;
        }
        toast(tx('common.saved'));
        draw();
      } catch (err) {
        oops(err);
      }
    });
  };
  draw();

  app.onchange = e => {
    const t = e.target as HTMLSelectElement;
    if (t.id === 'tagf') applyTagFilter(t.value);
  };
  // Dragged into a new order: kept as it is on the page, then saved.
  onSort('bank', async keys => {
    b.exercises = keys.map(k => b.exercises.find(x => x.id === k)!);
    try {
      await api('PUT', path, { order: keys });
    } catch (err) {
      oops(err);
    }
  });
  app.onclick = async e => {
    const t = e.target as HTMLElement;
    if (t.id === 'mkProgram') {
      try {
        const r = await api<{ id: string }>('POST', '/programs', {
          name: b.name,
          description: b.description,
          items: b.exercises.map(x => ({ exerciseId: x.id, active: true })),
        });
        go('program=' + r.id);
      } catch (err) {
        oops(err);
      }
      return;
    }
    if (t.id === 'official') {
      const box = t as HTMLInputElement;
      try {
        await api('PUT', path, { official: box.checked });
        b.official = box.checked;
        toast(tx(box.checked ? 'pep.published' : 'pep.unpublished'));
        draw();
      } catch (err) {
        box.checked = !box.checked;
        oops(err);
      }
      return;
    }
    if (t.id === 'del') {
      if (!confirm(tx('bank.deleteConfirm', { name: b.name, n: b.exercises.length }))) return;
      try {
        await api('DELETE', path);
        toast(tx('bank.deleted'));
        go('banks');
      } catch (err) {
        oops(err);
      }
    }
  };
}

/** Copies a bank the account may read (with `program`, a program of it too), then opens what was made. */
export async function copyAndOpen(kind: 'banks' | 'programs', id: string, program: boolean): Promise<void> {
  try {
    const r = await api<Copied>('POST', `/${kind}/${encodeURIComponent(id)}/copy`, program ? { program: true } : {});
    toast(tx('copy.done'));
    go(r.program ? 'today=' + r.program : 'bank=' + r.bank);
  } catch (err) {
    oops(err);
  }
}

/** A bank shared with the account, or a Banque Pep: read only, to copy. */
function readOnly(s: SessionView, b: BankView): void {
  app.innerHTML =
    top(navLinks(s, 'banks')) +
    `<main class="wrap">
    <p><a href="#banks">← ${h('nav.banks')}</a></p>
    <h1>${esc(b.name)}</h1>${credit(b)}
    ${b.official ? `<div class="health-box"><p>${h('health.long')}</p></div>` : ''}
    ${b.description ? `<div class="hint">${notes(b.description)}</div>` : ''}
    <div class="row mt">${b.exercises.length ? `<button type="button" class="btn" id="start">${h('copy.start')}</button>` : ''}<button type="button" class="btn ghost" id="copy">${h('copy.bank')}</button></div>
    <p class="hint">${h(b.official ? 'copy.pepHint' : 'copy.hint')}</p>
    ${tagFilter('tagf', b.exercises)}
    ${b.exercises.map(e => exerciseCard(e)).join('') || `<p class="empty">${h('config.bankEmpty')}</p>`}
  </main>${footer()}`;
  title(b.name);
  app.onchange = e => {
    const t = e.target as HTMLSelectElement;
    if (t.id === 'tagf') applyTagFilter(t.value);
  };
  app.onclick = e => {
    const t = e.target as HTMLElement;
    if (t.id === 'start') void copyAndOpen('banks', b.id, true);
    if (t.id === 'copy') void copyAndOpen('banks', b.id, false);
  };
}
