// A bank (#bank=<id>): its exercises in order (↑ ↓ to move them), each opening its editor; a new exercise; a program
// made of all its exercises; its name and notes; deleting it.
import type { BankView, SessionView } from '../../shared/api.ts';
import { $, app, esc, oops, toast } from './dom.ts';
import { api } from './api.ts';
import { top, footer, fatal, title } from './layout.ts';
import { navLinks, isOffline } from './session.ts';
import { go } from './nav.ts';
import { h, tx } from './lang.ts';
import { posName, thumb, notes } from './show.ts';

export async function viewBank(s: SessionView, id: string): Promise<void> {
  if (isOffline()) { fatal(tx('offline.needed'), navLinks(s, 'banks')); return; }
  let b: BankView;
  try { b = await api<BankView>('GET', '/banks/' + encodeURIComponent(id)); }
  catch (e) { fatal((e as Error).message, navLinks(s, 'banks')); return; }
  const path = '/banks/' + encodeURIComponent(b.id);

  const draw = (focus?: string): void => {
    const n = b.exercises.length;
    app.innerHTML = top(navLinks(s, 'banks')) + `<main class="wrap narrow">
      <p><a href="#banks">← ${h('nav.banks')}</a></p>
      <h1>${esc(b.name)}</h1>${b.description ? `<div class="hint">${notes(b.description)}</div>` : ''}
      <div class="row mt"><a class="btn" href="#newexercise=${esc(b.id)}">${h('bank.newExercise')}</a>${n ? `<button type="button" class="btn ghost" id="mkProgram">${h('bank.makeProgram')}</button>` : ''}</div>
      <div class="grp mt">${b.exercises.map((e, i) => `<div class="it"><a class="it" style="flex:1;border:0;padding:0" href="#exercise=${esc(e.id)}">${thumb(e)}<span class="nm"><b>${esc(e.name)}</b><small>${esc(posName(e.position))}${e.source ? ' · ' + esc(e.source) : ''}</small></span></a>
        <span class="mv"><button type="button" data-mv="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="${h('config.up', { what: e.name })}">↑</button><button type="button" data-mv="${i}" data-d="1" ${i === n - 1 ? 'disabled' : ''} aria-label="${h('config.down', { what: e.name })}">↓</button></span></div>`).join('')
        || `<p class="empty" style="padding:10px 14px">${h('config.bankEmpty')}</p>`}</div>
      <details class="mt"><summary>${h('bank.edit')}</summary>
        <form id="bankForm"><label class="f" for="bname">${h('bank.name')}</label><input type="text" id="bname" maxlength="120" value="${esc(b.name)}" required>
        <label class="f" for="bdesc">${h('bank.notes')}</label><textarea id="bdesc" maxlength="2000">${esc(b.description ?? '')}</textarea>
        <button class="btn mt">${h('common.save')}</button></form></details>
      <details class="danger"><summary>${h('bank.delete')}</summary><p class="hint">${h('bank.deleteHint')}</p><button type="button" class="btn danger" id="del">${h('bank.deleteNow')}</button></details>
    </main>${footer()}`;
    title(b.name);
    if (focus) ($<HTMLButtonElement>(focus) ?? $<HTMLButtonElement>(focus.replace(/data-d="(-?1)"/, (_, d) => `data-d="${d === '1' ? '-1' : '1'}"`)))?.focus();
    $('#bankForm').addEventListener('submit', async e => {
      e.preventDefault();
      const name = $<HTMLInputElement>('#bname').value.trim(), description = $<HTMLTextAreaElement>('#bdesc').value.trim() || null;
      try { await api('PUT', path, { name, description }); b.name = name; b.description = description; toast(tx('common.saved')); draw(); } catch (err) { oops(err); }
    });
  };
  draw();

  app.onclick = async e => {
    const t = e.target as HTMLElement;
    const m = t.closest<HTMLElement>('[data-mv]');
    if (m) {
      const i = Number(m.dataset.mv), j = i + Number(m.dataset.d);
      if (j < 0 || j >= b.exercises.length) return;
      [b.exercises[i], b.exercises[j]] = [b.exercises[j]!, b.exercises[i]!];
      draw(`[data-mv="${j}"][data-d="${m.dataset.d}"]`);
      try { await api('PUT', path, { order: b.exercises.map(x => x.id) }); } catch (err) { oops(err); }
      return;
    }
    if (t.id === 'mkProgram') {
      try {
        const r = await api<{ id: string }>('POST', '/programs', { name: b.name, description: b.description, items: b.exercises.map(x => ({ exerciseId: x.id, active: true })) });
        go('program=' + r.id);
      } catch (err) { oops(err); }
      return;
    }
    if (t.id === 'del') {
      if (!confirm(tx('bank.deleteConfirm', { name: b.name, n: b.exercises.length }))) return;
      try { await api('DELETE', path); toast(tx('bank.deleted')); go('banks'); } catch (err) { oops(err); }
    }
  };
}
