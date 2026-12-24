import { currentTheme, injectCss } from '../dom';
import { isHexColor, type Group } from '../types';

const CSS = `
.rht-menu{--rht-bg:#fff;--rht-fg:#1f2937;--rht-hover:#f1f5f9;--rht-line:#e2e8f0;
  min-width:170px;max-width:240px;max-height:60vh;overflow-y:auto;padding:4px;border-radius:8px;
  border:1px solid var(--rht-line);background:var(--rht-bg);color:var(--rht-fg);
  box-shadow:0 6px 24px rgba(0,0,0,.35)}
.rht-menu[data-rht-theme="dark"]{--rht-bg:#2b2d31;--rht-fg:#f3f4f6;--rht-hover:#3a3d42;
  --rht-line:#44474d;color-scheme:dark}
.rht-menu-tile{position:absolute;top:38px;left:0;z-index:20}
.rht-menu-float{position:fixed;z-index:2147483001}
.rht-menu-head{padding:6px 8px 4px;font-size:12px;font-weight:700;opacity:.7}
.rht-menu-item{display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;border:0;
  border-radius:6px;background:none;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer}
.rht-menu-item:hover{background:var(--rht-hover)}
.rht-dot{flex:0 0 auto;box-sizing:border-box;width:12px;height:12px;border-radius:50%;
  box-shadow:0 0 0 1px rgba(127,127,127,.5)}
.rht-dot-none{border:1px dashed #94a3b8;background:transparent;box-shadow:none}
.rht-menu-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`;

function item(label: string, color: string | null, current: boolean, onClick: () => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'rht-menu-item';
  b.setAttribute('role', 'menuitem');

  const dot = document.createElement('span');
  dot.className = color ? 'rht-dot' : 'rht-dot rht-dot-none';
  if (color) dot.style.background = color;

  const text = document.createElement('span');
  text.className = 'rht-menu-text';
  text.textContent = current ? `${label} ✓` : label;

  b.append(dot, text);
  b.addEventListener('click', onClick);
  return b;
}

/** currentId: undefined = nothing is checked (used when adding a new bookmark). */
export function createGroupMenu(
  groups: Group[],
  currentId: string | null | undefined,
  onChoose: (groupId: string | null) => void,
  heading?: string,
): HTMLElement {
  injectCss('rht-menu-styles', CSS);
  const m = document.createElement('div');
  m.className = 'rht-menu';
  m.dataset.rhtOwn = '';
  m.dataset.rhtTheme = currentTheme();
  m.setAttribute('role', 'menu');

  if (heading) {
    const h = document.createElement('div');
    h.className = 'rht-menu-head';
    h.textContent = heading;
    m.append(h);
  }
  m.append(item('No group', null, currentId === null, () => onChoose(null)));
  for (const g of groups) {
    const c = isHexColor(g.color) ? g.color : '#e5e7eb';
    m.append(item(g.name, c, currentId === g.id, () => onChoose(g.id)));
  }
  return m;
}

/** Popup next to `anchor`. Resolves to a group id, null (no group), or undefined (cancelled). */
export function pickGroup(anchor: Element, groups: Group[]): Promise<string | null | undefined> {
  return new Promise((resolve) => {
    const finish = (v: string | null | undefined) => {
      if (done) return;
      done = true;
      menu.remove();
      document.removeEventListener('mousedown', onOutside, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll, true);
      resolve(v);
    };
    let done = false;
    const menu = createGroupMenu(groups, undefined, (id) => finish(id), 'Add to group');
    menu.classList.add('rht-menu-float');

    const onOutside = (e: MouseEvent) => {
      if (!(e.target instanceof Node) || !menu.contains(e.target)) finish(undefined);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        finish(undefined);
      }
    };
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && menu.contains(e.target)) return;
      finish(undefined);
    };

    document.body.append(menu);
    const r = anchor.getBoundingClientRect();
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
    let top = r.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;

    document.addEventListener('mousedown', onOutside, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
  });
}