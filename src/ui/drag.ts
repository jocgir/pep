// Reordering a list by dragging (mouse, finger or pen): never ↑/↓ buttons, which take many clicks to bring the first
// one to the end. A list is an element with data-sort="<name>"; its items are its children with data-key; each item has a
// handle, grip(). Dragging the handle moves the item among its siblings as the pointer goes; letting go reports the new
// order to the page's handler, onSort(name, keys). The handle is a button: with the keyboard, the arrow keys move it.
import { esc } from './dom.ts';

type Handler = (keys: string[], name: string) => void;
const handlers = new Map<string, Handler>();

/** A list's handler: its name is data-sort's value up to the first « : » (data-sort="items:standing" → « items »). */
export function onSort(name: string, fn: Handler): void {
  handlers.set(name, fn);
}

/** The handle of an item, labelled for screen readers (« Déplacer Squat »). */
export const grip = (label: string): string =>
  `<button type="button" class="grip" aria-label="${esc(label)}" title="${esc(label)}">⠿</button>`;

const itemsOf = (list: HTMLElement): HTMLElement[] =>
  [...list.children].filter((c): c is HTMLElement => c instanceof HTMLElement && 'key' in c.dataset);
const report = (list: HTMLElement): void => {
  const name = list.dataset.sort!;
  handlers.get(name.split(':')[0]!)?.(
    itemsOf(list).map(i => i.dataset.key!),
    name,
  );
};
const parts = (g: Element): { item: HTMLElement; list: HTMLElement } | null => {
  const item = g.closest<HTMLElement>('[data-key]'),
    list = item?.parentElement;
  return item && list?.dataset.sort ? { item, list } : null;
};

let started = false;
/** Listens once, for every list of every page. */
export function enableDrag(): void {
  if (started) return;
  started = true;
  document.addEventListener('pointerdown', e => {
    const g = (e.target as Element).closest?.('.grip');
    if (!g || e.button > 0) return;
    const p = parts(g);
    if (!p) return;
    e.preventDefault();
    const { item, list } = p,
      before = itemsOf(list)
        .map(i => i.dataset.key)
        .join('\n');
    item.classList.add('dragging');
    list.classList.add('sorting');
    const move = (ev: PointerEvent): void => {
      ev.preventDefault();
      // The sibling under the pointer (rows or a grid): the item takes its place, the others shift by one.
      const sibs = itemsOf(list),
        from = sibs.indexOf(item);
      for (const [to, other] of sibs.entries()) {
        if (other === item) continue;
        const r = other.getBoundingClientRect();
        if (ev.clientY < r.top || ev.clientY > r.bottom || ev.clientX < r.left || ev.clientX > r.right) continue;
        list.insertBefore(item, to > from ? other.nextSibling : other);
        break;
      }
      // Near the edge of the window, it scrolls.
      if (ev.clientY < 60) scrollBy(0, -12);
      else if (ev.clientY > innerHeight - 60) scrollBy(0, 12);
    };
    const end = (): void => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      item.classList.remove('dragging');
      list.classList.remove('sorting');
      if (
        itemsOf(list)
          .map(i => i.dataset.key)
          .join('\n') !== before
      )
        report(list);
    };
    addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  });
  document.addEventListener('keydown', e => {
    const g = (e.target as Element).closest?.('.grip');
    if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const p = parts(g);
    if (!p) return;
    e.preventDefault();
    const { item, list } = p,
      sibs = itemsOf(list),
      i = sibs.indexOf(item),
      j = i + (e.key === 'ArrowUp' ? -1 : 1);
    if (j < 0 || j >= sibs.length) return;
    list.insertBefore(item, e.key === 'ArrowUp' ? sibs[j]! : sibs[j]!.nextSibling);
    const key = item.dataset.key!,
      name = list.dataset.sort!;
    report(list);
    // The page may draw again: the focus goes back to the same handle.
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`[data-sort="${CSS.escape(name)}"] > [data-key="${CSS.escape(key)}"] .grip`)?.focus(),
    );
  });
}
