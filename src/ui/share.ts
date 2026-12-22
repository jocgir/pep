// Whom a bank or a program is shared with (its owner only): the account's descaps groups, each whole or some of its
// sub-groups. Members read it and may copy it; they never change it. Each change is saved at once.
import type { ShareGroup, ShareTarget, ShareView } from '../../shared/api.ts';
import { esc, oops, toast } from './dom.ts';
import { api } from './api.ts';
import { h, tx } from './lang.ts';

let options: Promise<ShareGroup[]> | null = null;

/** The picker, in a box with this id; `save` sends the whole list. Drawn once the groups are known. */
export function sharePicker(id: string, current: ShareView[], save: (targets: ShareTarget[]) => Promise<void>): string {
  options ??= api<ShareGroup[]>('GET', '/share-options').catch(e => {
    options = null;
    throw e;
  });
  const on = new Set(current.map(s => s.id).filter((x): x is string => !!x));
  void options.then(
    groups => {
      const box = document.getElementById(id);
      if (!box) return;
      if (!groups.length) {
        box.innerHTML = `<p class="hint">${h('share.noGroup')}</p>`;
        return;
      }
      box.innerHTML = groups
        .map(
          g => `<div class="shg"><label class="pick"><input type="checkbox" data-share="group" value="${esc(g.id)}" ${on.has(g.id) ? 'checked' : ''}>${h('share.whole', { name: g.name })}</label>
      ${g.families.length ? `<div class="picks sub">${g.families.map(f => `<label class="pick"><input type="checkbox" data-share="family" value="${esc(f.id)}" ${on.has(f.id) ? 'checked' : ''} ${on.has(g.id) ? 'disabled' : ''}>${esc(f.name)}</label>`).join('')}</div>` : ''}</div>`,
        )
        .join('');
      box.addEventListener('change', async () => {
        const boxes = [...box.querySelectorAll<HTMLInputElement>('input[data-share]')];
        // A whole group already reaches its sub-groups.
        for (const g of boxes.filter(b => b.dataset.share === 'group'))
          for (const f of g.closest('.shg')!.querySelectorAll<HTMLInputElement>('input[data-share=family]')) f.disabled = g.checked;
        const targets = boxes
          .filter(b => b.checked && !b.disabled)
          .map(b => ({ kind: b.dataset.share as ShareTarget['kind'], id: b.value }));
        try {
          await save(targets);
          toast(targets.length ? tx('share.saved') : tx('share.private'));
        } catch (e) {
          oops(e);
        }
      });
    },
    e => {
      const box = document.getElementById(id);
      if (box) box.innerHTML = `<p class="err">${esc((e as Error).message)}</p>`;
    },
  );
  return `<div id="${id}" class="share"><p class="hint">…</p></div>`;
}
