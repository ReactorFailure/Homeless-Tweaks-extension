import { orderedBookmarks, type BookmarkData, type BookmarkStore } from '../bookmarks';
import { injectCss } from '../dom';
import { BOOKMARK_FILLED, FOLDER, GRIP, PENCIL, PLUS, STAT_LIKE, STAT_PLAYERS } from '../icons';
import { fetchGameInfos, fetchStats, type GameStats } from '../robloxApi';
import { isHexColor, type Bookmark, type Group } from '../types';
import { openGroupDialog } from '../ui/groupDialog';
import { createGroupMenu } from '../ui/groupMenu';
import { enableDragDrop } from './dragDrop';

const CSS = `
.rht-bookmarks{margin-bottom:36px}
.rht-bookmarks[hidden]{display:none}
.rht-section-head{display:flex;align-items:center;gap:12px;margin:0 0 16px}
.rht-section-title{margin:0;font-size:20px;font-weight:700;line-height:1.2;color:inherit}
.rht-link-btn{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;
  border:1px solid rgba(127,127,127,.4);border-radius:8px;background:transparent;
  color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.rht-link-btn:hover{background:rgba(127,127,127,.15)}
.rht-link-btn svg{width:14px;height:14px}
.rht-empty{margin:0 0 8px;font-size:14px;color:inherit;opacity:.75}
.rht-subtitle{margin:0 0 8px;font-size:13px;font-weight:600;opacity:.75}
.rht-ungrouped-hint{display:none;margin:0;padding:14px;border:1px dashed rgba(127,127,127,.6);
  border-radius:8px;font-size:13px;opacity:.8}
.rht-dragging-tile .rht-ungrouped-hint{display:block}

.rht-grid{display:grid;grid-template-columns:repeat(auto-fill,150px);gap:12px;justify-content:start}

.rht-group{margin-top:16px;padding:12px 16px 16px;border-radius:12px;
  background:var(--rht-group,#e5e7eb);color:#1f2937}
.rht-group-head{display:flex;align-items:center;gap:8px;margin-bottom:12px}
.rht-group .rht-group-name{margin:0;font-size:16px;font-weight:700;color:#111827}
.rht-group .rht-group-count{padding:1px 8px;border-radius:999px;background:rgba(0,0,0,.14);
  font-size:12px;font-weight:700;color:#111827}
.rht-group-grip{display:inline-flex;box-sizing:border-box;width:22px;height:26px;padding:3px 2px;
  color:#374151;cursor:grab;border-radius:6px}
.rht-group-grip:hover{background:rgba(0,0,0,.12)}
.rht-group-grip svg{display:block;width:100%;height:100%;pointer-events:none}
.rht-group-edit{display:inline-flex;box-sizing:border-box;width:26px;height:26px;padding:5px;
  border:0;border-radius:6px;background:transparent;color:#111827;cursor:pointer}
.rht-group-edit:hover{background:rgba(0,0,0,.12)}
.rht-group-edit svg{display:block;width:100%;height:100%}
.rht-group .rht-group-empty{margin:0;font-size:13px;color:#374151}
.rht-group .rht-tile-name{color:#111827}
.rht-group .rht-stat{color:#374151}
.rht-group .rht-stat-icon{color:#4b5563}

.rht-tile{position:relative;width:150px;cursor:grab}
.rht-tile-link{display:block;color:inherit;text-decoration:none}
.rht-tile-thumb{width:150px;height:150px;border-radius:8px;overflow:hidden;background:rgba(127,127,127,.2)}
.rht-tile-thumb img{display:block;width:100%;height:100%;object-fit:cover}
.rht-tile-name{margin-top:6px;font-size:14px;font-weight:600;line-height:1.3;word-break:break-word;
  overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.rht-tile-stats{display:flex;align-items:center;gap:12px;margin-top:6px;min-height:16px;font-size:12px}
.rht-stat{display:inline-flex;align-items:center;gap:4px;opacity:.85}
.rht-stat-icon{display:inline-flex;width:14px;height:14px;color:#8e949b}
.rht-stat-icon svg{width:100%;height:100%}
.rht-tile-btn{position:absolute;top:6px;box-sizing:border-box;width:28px;height:28px;padding:5px;
  border:0;border-radius:6px;background:rgba(0,0,0,.6);color:#fff;cursor:pointer;
  opacity:0;transition:opacity .12s}
.rht-tile-bm{right:6px}
.rht-tile-move{left:6px}
.rht-tile:hover .rht-tile-btn,.rht-tile-btn:focus-visible,.rht-tile.rht-menu-open .rht-tile-btn{opacity:1}
.rht-tile-btn svg{display:block;width:100%;height:100%}
@media (hover:none){.rht-tile-btn{opacity:1}}

/* drag and drop */
.rht-dragging{opacity:.4}
.rht-drop-before::before,.rht-drop-after::after{content:"";position:absolute;top:0;bottom:0;
  width:4px;border-radius:2px;background:#3b82f6;z-index:5}
.rht-drop-before::before{left:-8px}
.rht-drop-after::after{right:-8px}
.rht-drop-zone{outline:2px dashed #3b82f6;outline-offset:-2px;border-radius:8px}
.rht-gdrop-before{box-shadow:0 -5px 0 #3b82f6}
.rht-gdrop-after{box-shadow:0 5px 0 #3b82f6}
`;

// Stored data is untrusted once import/export exists, so validate before using it.
const isId = (s: string) => /^\d+$/.test(s);
const safeImg = (u?: string) => (u && u.startsWith('https://') ? u : null);
const safeColor = (c: string) => (isHexColor(c) ? c : '#e5e7eb');
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

function iconButton(cls: string, label: string, svg: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.title = label;
  b.setAttribute('aria-label', label);
  b.innerHTML = svg; // static icon constants only, never user data
  return b;
}

function stat(icon: string, text: string, title: string): HTMLElement {
  const s = document.createElement('span');
  s.className = 'rht-stat';
  s.title = title;
  const i = document.createElement('span');
  i.className = 'rht-stat-icon';
  i.innerHTML = icon; // static constant
  const t = document.createElement('span');
  t.textContent = text;
  s.append(i, t);
  return s;
}

function fillStats(box: HTMLElement, s: GameStats): void {
  const total = s.up + s.down;
  const likes = total > 0 ? `${Math.round((s.up / total) * 100)}%` : '--';
  box.replaceChildren(
    stat(STAT_LIKE, likes, 'Like ratio'),
    stat(STAT_PLAYERS, compact.format(s.playing), 'Playing now'),
  );
}

export function createBookmarksSection(store: BookmarkStore) {
  injectCss('rht-bookmarks-styles', CSS);

  const el = document.createElement('div');
  el.className = 'rht-bookmarks';
  el.dataset.rhtOwn = '';
  el.dataset.rhtRole = 'bookmarks';
  el.hidden = true; // revealed after the first render (avoids an "empty" flash)

  const head = document.createElement('div');
  head.className = 'rht-section-head';
  const title = document.createElement('h2');
  title.className = 'rht-section-title';
  title.textContent = 'Bookmarks';
  const newBtn = document.createElement('button');
  newBtn.type = 'button';
  newBtn.className = 'rht-link-btn';
  const plus = document.createElement('span');
  plus.innerHTML = PLUS; // static constant
  plus.style.display = 'inline-flex';
  const newLabel = document.createElement('span');
  newLabel.textContent = 'New group';
  newBtn.append(plus, newLabel);
  head.append(title, newBtn);

  const body = document.createElement('div');
  el.append(head, body);

  let data: BookmarkData = { bookmarks: {}, groups: [], order: [] };
  let menu: HTMLElement | null = null;
  let menuFor: string | null = null;

  const sortedGroups = () => [...data.groups].sort((a, b) => a.order - b.order);

  // ---- drag and drop ----
  const stopDnd = enableDragDrop(body, {
    moveBookmark: (placeId, groupId, before) =>
      void mutate(() => store.moveBookmark(placeId, groupId, before)),
    moveGroup: (id, before) => {
      const ids = sortedGroups()
        .map((g) => g.id)
        .filter((x) => x !== id);
      const i = before ? ids.indexOf(before) : -1;
      if (i === -1) ids.push(id);
      else ids.splice(i, 0, id);
      void mutate(() => store.reorderGroups(ids));
    },
  });

  // ---- live stats ----
  const statsCache = new Map<string, GameStats>();
  let lastFetch = 0;

  function paintStats(): void {
    body.querySelectorAll<HTMLElement>('[data-universe]').forEach((box) => {
      const s = statsCache.get(box.dataset.universe ?? '');
      if (s) fillStats(box, s);
    });
  }

  async function loadStats(force = false): Promise<void> {
    const ids = Object.values(data.bookmarks)
      .map((b) => b.universeId)
      .filter((id): id is string => !!id && isId(id));
    if (ids.length === 0) return;
    const missing = ids.some((id) => !statsCache.has(id));
    if (!force && !missing && Date.now() - lastFetch < 30_000) return;
    lastFetch = Date.now();
    try {
      const fresh = await fetchStats(ids);
      fresh.forEach((v, k) => statsCache.set(k, v));
      paintStats();
    } catch (err) {
      console.error('[RHT] stats failed', err);
    }
  }

// ---- keep names/thumbnails fresh (at most once an hour) ----
  const INFO_TTL = 60 * 60 * 1000;
  let syncingInfo = false;

  async function syncInfo(): Promise<void> {
    if (syncingInfo || Date.now() - (data.infoCheckedAt ?? 0) < INFO_TTL) return;
    const ids = [
      ...new Set(
        Object.values(data.bookmarks)
          .map((b) => b.universeId)
          .filter((id): id is string => !!id && isId(id)),
      ),
    ];
    if (ids.length === 0) return;
    syncingInfo = true;
    try {
      // The save triggers store.onChange, which redraws with the new data.
      await store.applyInfo(await fetchGameInfos(ids));
    } catch (err) {
      console.error('[RHT] info refresh failed', err);
    } finally {
      syncingInfo = false;
    }
  }

  const timer = window.setInterval(() => {
    if (!document.hidden && !el.hidden) void loadStats(true);
  }, 60_000);

  async function refresh(): Promise<void> {
    data = await store.load();
    closeMenu();
    render();
    el.hidden = false;
    paintStats(); // instant, from cache
    void loadStats();
    void syncInfo();
  }

  /** Run a store change, then redraw (works even if the adapter has no onChange). */
  async function mutate(fn: () => Promise<unknown>): Promise<void> {
    await fn();
    await refresh();
  }

  // ---- move-to-group menu ----
  function closeMenu(): void {
    menu?.remove();
    menu = null;
    menuFor = null;
    document.removeEventListener('click', onDocClick, true);
    el.querySelectorAll('.rht-menu-open').forEach((t) => t.classList.remove('rht-menu-open'));
  }

  function onDocClick(e: MouseEvent): void {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (menu?.contains(t) || t.closest('.rht-tile-move')) return; // those handle themselves
    closeMenu();
  }

  function toggleMenu(tile: HTMLElement, b: Bookmark): void {
    if (menu && menuFor === b.placeId) {
      closeMenu();
      return;
    }
    closeMenu();
    const m = createGroupMenu(sortedGroups(), b.groupId, (id) =>
      void mutate(() => store.setGroup(b.placeId, id)),
    );
    m.classList.add('rht-menu-tile');
    tile.append(m);
    tile.classList.add('rht-menu-open');
    menu = m;
    menuFor = b.placeId;
    document.addEventListener('click', onDocClick, true);
  }

  // ---- group dialogs ----
  async function newGroup(): Promise<void> {
    const res = await openGroupDialog({ title: 'New group' });
    if (res?.action === 'save') await mutate(() => store.addGroup(res.name, res.color));
  }

  async function editGroup(g: Group): Promise<void> {
    const res = await openGroupDialog({
      title: 'Edit group',
      name: g.name,
      color: safeColor(g.color),
      canDelete: true,
    });
    if (!res) return;
    if (res.action === 'save') {
      await mutate(() => store.updateGroup(g.id, { name: res.name, color: res.color }));
    } else {
      await mutate(() => store.deleteGroup(g.id));
    }
  }

  newBtn.addEventListener('click', () => void newGroup());

  // ---- rendering ----
  function createTile(b: Bookmark): HTMLElement {
    const tile = document.createElement('div');
    tile.className = 'rht-tile';
    tile.dataset.placeId = b.placeId;
    tile.draggable = true;

    const link = document.createElement('a');
    link.className = 'rht-tile-link';
    link.href = `/games/${b.placeId}`;
    link.title = b.name;
    link.draggable = false; // so the tile drags, not the link

    const thumb = document.createElement('div');
    thumb.className = 'rht-tile-thumb';
    const src = safeImg(b.thumb);
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = b.name;
      img.loading = 'lazy';
      img.draggable = false;
      thumb.append(img);
    }
    const name = document.createElement('div');
    name.className = 'rht-tile-name';
    name.textContent = b.name;

    const stats = document.createElement('div');
    stats.className = 'rht-tile-stats';
    if (b.universeId && isId(b.universeId)) stats.dataset.universe = b.universeId;

    link.append(thumb, name, stats);
    tile.append(link);

    const remove = iconButton('rht-tile-btn rht-tile-bm', `Remove bookmark: ${b.name}`, BOOKMARK_FILLED);
    remove.addEventListener('click', () => void mutate(() => store.remove(b.placeId)));
    tile.append(remove);

    if (data.groups.length > 0) {
      const move = iconButton('rht-tile-btn rht-tile-move', 'Move to group', FOLDER);
      move.addEventListener('click', () => toggleMenu(tile, b));
      tile.append(move);
    }
    return tile;
  }

  function createGrid(items: Bookmark[]): HTMLElement {
    const grid = document.createElement('div');
    grid.className = 'rht-grid';
    grid.replaceChildren(...items.map(createTile));
    return grid;
  }

  function createGroupPanel(g: Group, items: Bookmark[]): HTMLElement {
    const panel = document.createElement('div');
    panel.className = 'rht-group';
    panel.dataset.groupId = g.id;
    panel.dataset.dropGroup = g.id;
    panel.style.setProperty('--rht-group', safeColor(g.color));

    const header = document.createElement('div');
    header.className = 'rht-group-head';

    const grip = document.createElement('span'); // a span: Firefox won't drag <button>s
    grip.className = 'rht-group-grip';
    grip.draggable = true;
    grip.title = 'Drag to reorder this group';
    grip.innerHTML = GRIP; // static constant

    const name = document.createElement('h3');
    name.className = 'rht-group-name';
    name.textContent = g.name;
    const count = document.createElement('span');
    count.className = 'rht-group-count';
    count.textContent = String(items.length);
    const edit = iconButton('rht-group-edit', `Edit group: ${g.name}`, PENCIL);
    edit.addEventListener('click', () => void editGroup(g));
    header.append(grip, name, count, edit);
    panel.append(header);

    if (items.length > 0) {
      panel.append(createGrid(items));
    } else {
      const empty = document.createElement('p');
      empty.className = 'rht-group-empty';
      empty.textContent = 'No games here yet. Drag a bookmark in, or use the folder icon on one.';
      panel.append(empty);
    }
    return panel;
  }

  function render(): void {
    const groups = sortedGroups();
    const known = new Set(groups.map((g) => g.id));
    const items = orderedBookmarks(data).filter((b) => isId(b.placeId));

    const byGroup = new Map<string, Bookmark[]>();
    const ungrouped: Bookmark[] = [];
    for (const b of items) {
      if (b.groupId && known.has(b.groupId)) {
        const list = byGroup.get(b.groupId) ?? [];
        list.push(b);
        byGroup.set(b.groupId, list);
      } else {
        ungrouped.push(b); // also catches groups that no longer exist
      }
    }

    const nodes: Node[] = [];
    if (items.length === 0) {
      const p = document.createElement('p');
      p.className = 'rht-empty';
      p.textContent =
        'No bookmarks yet. Click the bookmark icon on a game page, or hover over any game and click the icon in its corner.';
      nodes.push(p);
    }

    if (ungrouped.length > 0 || groups.length > 0) {
      const wrap = document.createElement('div');
      wrap.className = 'rht-ungrouped';
      wrap.dataset.dropGroup = ''; // '' = no group
      if (ungrouped.length > 0) {
        if (groups.length > 0) {
          const sub = document.createElement('div');
          sub.className = 'rht-subtitle';
          sub.textContent = 'Ungrouped';
          wrap.append(sub);
        }
        wrap.append(createGrid(ungrouped));
      } else {
        const hint = document.createElement('p');
        hint.className = 'rht-ungrouped-hint';
        hint.textContent = 'Drop here to take a game out of its group';
        wrap.append(hint);
      }
      nodes.push(wrap);
    }

    for (const g of groups) nodes.push(createGroupPanel(g, byGroup.get(g.id) ?? []));
    body.replaceChildren(...nodes);
  }

  function destroy(): void {
    window.clearInterval(timer);
    stopDnd();
    closeMenu();
    el.remove();
  }

  return { el, refresh, destroy };
}