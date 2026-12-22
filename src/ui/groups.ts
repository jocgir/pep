// Groups (#groups): the account's descaps groups. For each one, a switch to show the group how its days go (boxes ticked
// out of boxes planned, per day, nothing else), and the last two weeks of the members who show theirs. Off by default,
// group by group. Groups are made and managed in Potluck or Pigeon; their members are the same in every app.
import type { GroupResults, SessionView } from '../../shared/api.ts';
import { dayKey } from '../../shared/rules.ts';
import { formatDate } from 'descaps-common/i18n';
import { app, esc, oops, toast } from './dom.ts';
import { api } from './api.ts';
import { top, footer, fatal, title } from './layout.ts';
import { navLinks, isOffline } from './session.ts';
import { h, tx, lang } from './lang.ts';
import { dayNames } from './show.ts';

/** One person's days: a small ring per day, filled by how much was done; a dashed one for a day with nothing planned. */
function days(p: GroupResults['people'][number]): string {
  const names = dayNames('narrow');
  return `<div class="week res">${p.days
    .map((d, i) => {
      const date = new Date(d.day + 'T12:00:00');
      const label =
        formatDate(lang(), date, { weekday: 'long', day: 'numeric', month: 'long' }) +
        ' : ' +
        (d.planned ? tx('today.count', { n: d.done, total: d.planned }) : tx('today.rest'));
      return `<span class="${d.planned ? '' : 'off'}${i === p.days.length - 1 ? ' now' : ''}" title="${esc(label)}"><i style="--p:${d.planned ? d.done / d.planned : 0}" aria-hidden="true"></i>${esc(names[date.getDay()]!)}<span class="sr" hidden>${esc(label)}</span></span>`;
    })
    .join('')}</div>`;
}

export async function viewGroups(s: SessionView): Promise<void> {
  if (isOffline()) {
    fatal(tx('offline.needed'), navLinks(s, 'groups'));
    return;
  }
  let groups: GroupResults[];
  const load = async (): Promise<GroupResults[]> => api<GroupResults[]>('GET', '/groups?today=' + dayKey(new Date()));
  try {
    groups = await load();
  } catch (e) {
    fatal((e as Error).message, navLinks(s, 'groups'));
    return;
  }
  const draw = (): void => {
    app.innerHTML =
      top(navLinks(s, 'groups')) +
      `<main class="wrap narrow"><h1>${h('groups.title')}</h1><p class="hint">${h('groups.intro')}</p>
      ${
        groups
          .map(
            g => `<section class="card mt"><h2>${esc(g.name)}</h2>
        <label class="row" style="gap:10px"><input type="checkbox" role="switch" data-results="${esc(g.id)}" ${g.sharing ? 'checked' : ''} style="width:22px;height:22px">${h('groups.share')}</label>
        <p class="hint">${h('groups.shareHint')}</p>
        ${
          g.people.length
            ? `<div class="people">${g.people.map(p => `<div class="person"><b>${esc(p.name)}${p.me ? ` <small>(${h('groups.me')})</small>` : ''}</b>${days(p)}</div>`).join('')}</div>`
            : `<p class="empty">${h('groups.nobody')}</p>`
        }
      </section>`,
          )
          .join('') || `<p class="empty">${h('groups.none')}</p>`
      }
    </main>${footer()}`;
    title(tx('groups.title'));
  };
  draw();
  app.onchange = async e => {
    const t = e.target as HTMLInputElement;
    if (!t.dataset.results) return;
    try {
      await api('PUT', `/groups/${encodeURIComponent(t.dataset.results)}/results`, { share: t.checked });
      toast(tx(t.checked ? 'groups.shared' : 'groups.unshared'));
      groups = await load();
      draw();
    } catch (err) {
      t.checked = !t.checked;
      oops(err);
    }
  };
}
