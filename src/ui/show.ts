// How exercises are shown, in every view: their images with their source, their dosage as chips, thumbnails, the
// names of positions, slots and days.
import type { Access, ExerciseView, ImageView, ItemView } from '../../shared/api.ts';
import {
  DEFAULT_PERSONA,
  personaOrder,
  DOSAGE_FIELDS,
  effective,
  hasOwn,
  type Dosage,
  type DosageField,
  type Persona,
  type Position,
  type Slot,
} from '../../shared/rules.ts';
import { formatList, formatNumber, locale } from 'descaps-common/i18n';
import { feltText, loadText } from './units.ts';
import { esc } from './dom.ts';
import { h, tx, lang } from './lang.ts';
import { NO_PIC } from './layout.ts';
import { TAG_GROUPS, TAG_KEY, type ExerciseTags } from '../../shared/tags.ts';
import type { MessageKey } from './lang.ts';

// ---------- Texts shown translated to their owner ----------
/** Above a form that changes texts shown translated: it shows, and changes, the texts as written. */
export function originalNote(o: { lang: string } | undefined): string {
  if (!o) return '';
  const name = new Intl.DisplayNames([locale(lang())], { type: 'language' }).of(o.lang) ?? o.lang;
  return `<p class="hint orig">${h('edit.original', { lang: name })}</p>`;
}

// ---------- Tags: what an exercise works ----------
type TagGroup = keyof typeof TAG_GROUPS;
const tagName = (g: TagGroup, v: string): string => tx(`tag.${TAG_KEY[g]}.${v}` as MessageKey);
/** An exercise's tags as chips: its type and region, its muscles (the main ones in bold), its joints, its movement.
 *  Short (a list row): its type and main muscles only. */
export function tagChips(t: ExerciseTags | null, short = false): string {
  if (!t) return '';
  const order: TagGroup[] = short ? ['types', 'primary'] : ['types', 'regions', 'primary', 'secondary', 'joints', 'patterns', 'equipment'];
  const chips = order.flatMap(g =>
    t[g].map(v => `<span class="tg tg-${g}" title="${esc(tx(`tag.group.${g}` as MessageKey))}">${esc(tagName(g, v))}</span>`),
  );
  return chips.length ? `<div class="tags${short ? ' sm' : ''}" aria-label="${esc(tx('tag.title'))}">${chips.join('')}</div>` : '';
}
/** The values an exercise may be filtered by: « type:strength », « muscle:quads » (main or helping), « joint:knee »… */
export const tagValues = (t: ExerciseTags | null): string[] =>
  !t
    ? []
    : [
        ...new Set([
          ...t.types.map(v => 'type:' + v),
          ...t.regions.map(v => 'region:' + v),
          ...[...t.primary, ...t.secondary].map(v => 'muscle:' + v),
          ...t.joints.map(v => 'joint:' + v),
        ]),
      ];
/** A menu to show only the exercises that work something, from the values the exercises have; empty without tags. */
export function tagFilter(id: string, exs: { tags: ExerciseTags | null }[]): string {
  const have = new Set(exs.flatMap(e => tagValues(e.tags)));
  if (!have.size) return '';
  const groups: [string, TagGroup][] = [
    ['type', 'types'],
    ['region', 'regions'],
    ['muscle', 'primary'],
    ['joint', 'joints'],
  ];
  const opts = groups
    .map(([k, g]) => {
      const vs = TAG_GROUPS[g].filter(v => have.has(`${k}:${v}`));
      return vs.length
        ? `<optgroup label="${esc(tx(`tag.filter.${k}` as MessageKey))}">${vs.map(v => `<option value="${k}:${v}">${esc(tagName(g, v))}</option>`).join('')}</optgroup>`
        : '';
    })
    .join('');
  return `<label class="row tagf" style="gap:8px"><span>${h('tag.filter')}</span><select id="${id}"><option value="">${h('tag.all')}</option>${opts}</select></label>`;
}
/** Shows only the elements whose data-tags hold the value chosen (all when none). */
export function applyTagFilter(value: string, root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>('[data-tags]')) el.hidden = !!value && !el.dataset.tags!.split(' ').includes(value);
}

export const posName = (p: Position): string => tx(`pos.${p}` as const);
export const posHint = (p: Position): string => tx(`pos.${p}.hint` as const);
export const slotName = (s: Slot): string => tx(`slot.${s}` as const);
/** The days of the week, Sunday first, short (« lun. ») or long, in the page's language. */
export function dayNames(style: 'short' | 'long' | 'narrow' = 'short'): string[] {
  const f = new Intl.DateTimeFormat(locale(lang()), { weekday: style, timeZone: 'UTC' });
  return [0, 1, 2, 3, 4, 5, 6].map(i => f.format(new Date(Date.UTC(2023, 0, 1 + i))));
}
/** The week's days in the order of the page's region (Monday first, except where the week starts on Sunday). */
export function weekOrder(): number[] {
  const info = new Intl.Locale(locale(lang())) as unknown as { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } };
  const first = (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1;
  const f = first % 7;
  return [0, 1, 2, 3, 4, 5, 6].map(i => (f + i) % 7);
}
/** Days as words: « every day », or « Mon., Wed. and Fri. ». */
export function daysText(days: number[]): string {
  if (days.length === 7) return tx('days.every');
  const names = dayNames('short');
  return formatList(
    lang(),
    weekOrder()
      .filter(d => days.includes(d))
      .map(d => names[d]!),
  );
}

/** A dosage value as words: « 10 », « 5 s », « 1:30 ». */
export function doseValue(f: DosageField, v: number): string {
  if (f === 'reps' || f === 'sets') return formatNumber(lang(), v);
  if (f === 'load') return loadText(v);
  if (f === 'duration' && v >= 60) return tx('dose.minSec', { m: Math.floor(v / 60), s: String(v % 60).padStart(2, '0') });
  return tx('dose.sec', { n: v });
}
/** The values' chips; on a machine with a ratio, the resistance really felt after the load. */
const chip = (d: Dosage, ratio: number | null = null): string =>
  DOSAGE_FIELDS.filter(f => d[f] != null)
    .map(
      f =>
        `<span>${h(`dose.${f}` as const)} <b>${esc(doseValue(f, d[f]!))}</b></span>` +
        (f === 'load' && feltText(d.load!, ratio) ? `<span>${h('dose.felt')} <b>${esc(feltText(d.load!, ratio)!)}</b></span>` : ''),
    )
    .join('');
/** The dosage chips of an exercise in a program: « My dosage » and its values when the program has its own; else the
 *  exercise's words (« 5 to 10, twice a day ») or values, and « to be set with your physiotherapist ». */
export function doseChips(ex: ExerciseView, it: ItemView | null): string {
  const own = it ? hasOwn(it.dosage) : false;
  let inner: string;
  if (own && it) inner = `<span class="tag">${h('dose.mine')}</span>${chip(effective(ex.dosage, it.dosage), ex.ratio)}`;
  // The words, one chip per part (« Repetitions: 5 to 10 · Hold: 5 s »), as on the knee page.
  else
    inner =
      (ex.doseNote
        ? ex.doseNote
            .split(/\s+·\s+/)
            .map(x => `<span>${esc(x)}</span>`)
            .join('')
        : chip(ex.dosage, ex.ratio)) + (ex.doseTodo ? `<span class="q">${h('dose.todo')}</span>` : '');
  if (it?.note) inner += `<span>${esc(it.note)}</span>`;
  return inner ? `<div class="dose">${inner}</div>` : '';
}
/** The exercise is waiting for its dosage: to be set with a professional, and the program has none of its own. */
export const isTodo = (ex: ExerciseView, it: ItemView | null): boolean => ex.doseTodo && !(it && hasOwn(it.dosage));

/** Where an image comes from, as a caption: « Source: Title, Publisher (link) · note », or « Own image ». */
export function sourceLine(img: ImageView): string {
  const s = img.source;
  if (s.kind === 'own') return h('source.own') + (s.note ? ' · ' + esc(s.note) : '');
  const what = [s.title, s.publisher].filter(Boolean).map(esc).join(', ');
  const link = s.url
    ? ` <a href="${esc(s.url)}" target="_blank" rel="noopener">${what ? h('source.link') : esc(new URL(s.url).hostname)}</a>`
    : '';
  return h('source.external', { what: what || tx('source.unknown') }) + link + (s.note ? ' · ' + esc(s.note) : '');
}
/** Whom the account wants the pictures to show (its session says), or null: everyone. */
let wanted: Persona = DEFAULT_PERSONA;
export const wantPersona = (p: Persona | null): void => {
  wanted = p ?? DEFAULT_PERSONA;
};
/** An exercise's pictures for the account. When some show a persona, only those of one persona are shown: the one the
 *  account chose, else the nearest one there is (personaOrder); the drawing they were made from is never shown then. In
 *  order: the first side's steps, then the other side's. */
export function picturesFor(images: ImageView[]): ImageView[] {
  const people = images.filter(i => i.persona);
  if (!people.length) return images;
  const who = personaOrder(wanted).find(p => people.some(i => i.persona === p));
  return people
    .filter(i => i.persona === who)
    .map((img, i) => ({ img, i }))
    .sort((a, b) => (a.img.side ?? 1) - (b.img.side ?? 1) || (a.img.step ?? 0) - (b.img.step ?? 0) || a.i - b.i)
    .map(x => x.img);
}
/** What a picture of a sequence shows: its step (the start, the end, or its number) and, when there are two, its side. */
function stepLabel(img: ImageView, all: ImageView[]): string {
  const steps = Math.max(...all.filter(i => (i.side ?? 1) === (img.side ?? 1)).map(i => i.step ?? 0));
  const step = !img.step || steps < 2 ? '' : steps === 2 ? tx(img.step === 1 ? 'pic.start' : 'pic.end') : tx('pic.step', { n: img.step });
  const side = all.some(i => i.side === 2) ? tx(img.side === 2 ? 'pic.side2' : 'pic.side1') : '';
  return [step, side].filter(Boolean).join(' · ');
}
const figureHtml = (
  ex: ExerciseView,
  img: ImageView,
): string => `<figure><div class="pic"><img class="${img.fit === 'contain' ? 'fit' : ''}" src="${esc(img.url)}" alt="${esc(ex.name)}" loading="lazy"></div>
    <figcaption>${sourceLine(img)}</figcaption></figure>`;
/** A person's pictures of an exercise done in steps or on each side: one frame at a time, in turn (a touch shows the
 *  next and stops it), its step and side named on it; side by side for those who prefer less motion (style.css). */
function sequence(ex: ExerciseView, imgs: ImageView[], all = imgs): string {
  if (imgs.length < 2) return imgs.map(img => figureHtml(ex, img)).join('');
  const labels = imgs.map(img => stepLabel(img, all));
  return `<figure><div class="pic seq" role="button" tabindex="0" aria-label="${esc(tx('pic.next'))}">${imgs
    .map(
      (img, i) =>
        `<img class="${img.fit === 'contain' ? 'fit' : ''}${i ? '' : ' on'}" src="${esc(img.url)}" alt="${esc(ex.name + (labels[i] ? ' – ' + labels[i] : ''))}" data-label="${esc(labels[i])}" loading="lazy">`,
    )
    .join('')}
    <span class="seqLabel">${esc(labels[0])}</span></div><figcaption>${sourceLine(imgs[0]!)}</figcaption></figure>`;
}
/** An exercise's images, each with its source under it; a placeholder persona when it has none. A persona's pictures
 *  of several steps or sides make one sequence. */
export function pictures(ex: ExerciseView, all = true): string {
  const imgs = picturesFor(ex.images);
  if (!imgs.length) return `<div class="pic none">${NO_PIC}</div>`;
  if (imgs.some(i => i.step || i.side)) return `<div class="pics">${sequence(ex, imgs)}</div>`;
  return `<div class="pics">${(all ? imgs : imgs.slice(0, 1)).map(img => figureHtml(ex, img)).join('')}</div>`;
}
/** Some of an exercise's pictures (the timer's, for a phase), out of all those the account sees: one at a time, in turn. */
export const somePictures = (ex: ExerciseView, imgs: ImageView[], all: ImageView[]): string =>
  imgs.length ? sequence(ex, imgs.some(i => i.step || i.side) ? imgs : imgs.slice(0, 1), all) : '';
/** How an exercise is done, in words. */
export const howTo = (ex: ExerciseView): string =>
  (ex.description ? `<p>${esc(ex.description)}</p>` : '') +
  (ex.warning ? `<p class="warn">${esc(ex.warning)}</p>` : '') +
  (ex.caption ? `<p class="cap">${esc(ex.caption)}</p>` : '') +
  (ex.note ? `<p class="cap note">${esc(ex.note)}</p>` : '');
/** A small picture for lists (its source is shown on the exercise itself): for a sequence, the position reached. */
export function thumb(ex: ExerciseView): string {
  const imgs = picturesFor(ex.images),
    first = imgs.filter(i => i.side !== 2);
  const img = imgs.some(i => i.step) ? (first[first.length - 1] ?? imgs[0]) : imgs[0];
  return img
    ? `<span class="th"><img class="${img.fit === 'contain' ? '' : 'ph'}" src="${esc(img.url)}" alt="" loading="lazy"></span>`
    : `<span class="th none">${NO_PIC}</span>`;
}

// The sequences turn by themselves, every few seconds (not when the page is hidden, nor for those who prefer less motion);
// a touch (or Enter) shows the next picture and stops that one.
const SEQ_MS = 2000;
function nextFrame(s: Element): void {
  const imgs = [...s.querySelectorAll<HTMLImageElement>('img')],
    i = imgs.findIndex(x => x.classList.contains('on'));
  imgs[i]?.classList.remove('on');
  const n = imgs[(i + 1) % imgs.length]!;
  n.classList.add('on');
  const label = s.querySelector('.seqLabel');
  if (label) label.textContent = n.dataset.label ?? '';
}
setInterval(() => {
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.seq:not(.held)').forEach(nextFrame);
}, SEQ_MS);
const touch = (e: Event): void => {
  const s = (e.target as Element | null)?.closest?.('.seq');
  if (!s || (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  s.classList.add('held');
  nextFrame(s);
};
document.addEventListener('click', touch);
document.addEventListener('keydown', touch);

/** A program's or a bank's notes: paragraphs, and lines starting with « - » as a list. */
export function notes(text: string): string {
  const out: string[] = [];
  let list: string[] = [];
  const flush = (): void => {
    if (list.length) out.push(`<ul>${list.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`);
    list = [];
  };
  for (const line of text.split('\n').map(l => l.trim())) {
    if (/^[-•*]\s+/.test(line)) {
      list.push(line.replace(/^[-•*]\s+/, ''));
      continue;
    }
    flush();
    if (line) out.push(`<p>${esc(line)}</p>`);
  }
  flush();
  return out.join('');
}

/** An exercise as a card, read only: its pictures with their source, what to do, its dosage (a program's own when given). */
export function exerciseCard(ex: ExerciseView, it: ItemView | null = null): string {
  return `<section class="ex ro" data-tags="${esc(tagValues(ex.tags).join(' '))}">
    ${pictures(ex)}
    <div>${ex.source ? `<div class="src">${esc(ex.source)}</div>` : ''}
      <h3>${esc(ex.name)}</h3>
      ${ex.description ? `<p>${esc(ex.description)}</p>` : ''}
      ${ex.warning ? `<p class="warn">${esc(ex.warning)}</p>` : ''}
      ${ex.caption ? `<p class="cap">${esc(ex.caption)}</p>` : ''}
      ${doseChips(ex, it)}
      ${tagChips(ex.tags)}
      ${ex.videoUrl ? `<p><a href="${esc(ex.videoUrl)}" target="_blank" rel="noopener">${h('today.video')}</a></p>` : ''}
    </div>
  </section>`;
}

/** How a bank or a program reaches the reader, and what it was copied from: « Banque Pep », « Shared by Ana in
 *  Famille », « Copy of “Mobilité” by Ana ». */
export function credit(a: Access): string {
  const out: string[] = [];
  if (a.official) out.push(`<span class="tag pep">${h('pep.badge')}</span>`);
  if (!a.mine && !a.official) {
    const groups = formatList(lang(), a.sharedIn);
    out.push(`<span class="by">${a.author ? h('share.by', { name: a.author, groups }) : h('share.in', { groups })}</span>`);
  }
  if (a.attribution) {
    const at = a.attribution;
    out.push(
      `<span class="by">${at.official ? h('copy.ofPep', { name: at.name }) : at.author ? h('copy.ofBy', { name: at.name, author: at.author }) : h('copy.of', { name: at.name })}</span>`,
    );
  }
  if (a.machine) out.push(`<span class="by">${h('credit.machine')}</span>`);
  return out.length ? `<p class="credit">${out.join(' ')}</p>` : '';
}
