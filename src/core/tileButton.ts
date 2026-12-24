import { createBookmarkStore } from './bookmarks';
import { injectCss } from './dom';
import { BOOKMARK_FILLED, BOOKMARK_OUTLINE } from './icons';
import { fetchGameInfo, placeToUniverse } from './robloxApi';
import type { StorageAdapter } from './storage';
import { chooseGroup } from './groupChoice';

// If Roblox changes its markup, these two selectors are the ones to update.
const LINK = 'a.game-card-link';
const THUMB = '.thumbnail-2d-container, .featured-game-icon-container, .game-card-thumb-container';

const SIZE = 30;
const INSET = 6;

const CSS = `
.rht-float-bm{
  position:fixed;z-index:2147483000;box-sizing:border-box;width:${SIZE}px;height:${SIZE}px;padding:6px;
  border:0;border-radius:8px;background:rgba(0,0,0,.65);color:#fff;cursor:pointer;
}
.rht-float-bm:hover{background:rgba(0,0,0,.85)}
.rht-float-bm[aria-pressed="true"]{color:#60a5fa}
.rht-float-bm[hidden]{display:none}
.rht-float-bm svg{display:block;width:100%;height:100%}
`;

interface TileInfo {
  placeId: string;
  universeId?: string;
}

function readTile(link: HTMLAnchorElement): TileInfo | null {
  const href = link.getAttribute('href') ?? '';
  const placeId = /\/games\/(\d+)/.exec(href)?.[1];
  if (!placeId) return null;
  const universeId =
    /[?&]universeId=(\d+)/.exec(href)?.[1] ?? (/^\d+$/.test(link.id) ? link.id : undefined);
  return universeId ? { placeId, universeId } : { placeId };
}

export function startTileButtons(storage: StorageAdapter): () => void {
  injectCss('rht-tile-styles', CSS);
  const store = createBookmarkStore(storage);

  let saved = new Set<string>();
  let current: TileInfo | null = null;
  let currentLink: HTMLAnchorElement | null = null;
  let busy = false;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rht-float-bm';
  btn.hidden = true;
  btn.dataset.rhtOwn = '';
  document.body.append(btn);

  const sync = () => {
    const on = current !== null && saved.has(current.placeId);
    const label = on ? 'Remove bookmark' : 'Bookmark this game';
    btn.setAttribute('aria-pressed', String(on));
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.innerHTML = on ? BOOKMARK_FILLED : BOOKMARK_OUTLINE; // static constants
  };

  const reload = async () => {
    saved = new Set(Object.keys((await store.load()).bookmarks));
    sync();
  };

  const hide = () => {
    btn.hidden = true;
    current = null;
    currentLink = null;
  };

  const show = (link: HTMLAnchorElement) => {
    const info = readTile(link);
    if (!info) {
      hide();
      return;
    }
    current = info;
    currentLink = link;
    const target = link.querySelector<HTMLElement>(THUMB) ?? link;
    const r = target.getBoundingClientRect();
    btn.style.left = `${Math.round(r.right - SIZE - INSET)}px`;
    btn.style.top = `${Math.round(r.top + INSET)}px`;
    btn.hidden = false;
    sync();
  };

  const onOver = (e: MouseEvent) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t === btn || btn.contains(t)) return; // moving onto the button: keep it
    if (t.closest('.rht-menu')) return;
    const link = t.closest<HTMLAnchorElement>(LINK);
    if (!link) {
      hide();
    } else if (link !== currentLink || btn.hidden) {
      show(link);
    }
  };

  const toggle = async (info: TileInfo) => {
  busy = true;
  try {
    const adding = !saved.has(info.placeId);
    let groupId: string | null = null;
    if (adding) {
      const picked = await chooseGroup(storage, store, btn);
      if (picked === undefined) return; // cancelled
      groupId = picked;
      saved.add(info.placeId);
    } else {
      saved.delete(info.placeId);
    }
    sync(); // optimistic
    if (adding) {
      const universeId = info.universeId ?? (await placeToUniverse(info.placeId));
      const game = await fetchGameInfo(universeId);
      await store.add({
        placeId: info.placeId,
        universeId,
        name: game.name,
        groupId,
        ...(game.thumb ? { thumb: game.thumb } : {}),
      });
    } else {
      await store.remove(info.placeId);
    }
  } catch (err) {
    console.error('[RHT] bookmark failed', err);
    await reload(); // revert the icon
  } finally {
    busy = false;
  }
};

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (current && !busy) void toggle(current);
  });

  document.addEventListener('mouseover', onOver);
  window.addEventListener('scroll', hide, true); // also catches inner scrollers (carousels)
  window.addEventListener('resize', hide);
  document.documentElement.addEventListener('mouseleave', hide);

  const unsubscribe = store.onChange(() => void reload());
  void reload();

  return () => {
    document.removeEventListener('mouseover', onOver);
    window.removeEventListener('scroll', hide, true);
    window.removeEventListener('resize', hide);
    document.documentElement.removeEventListener('mouseleave', hide);
    unsubscribe();
    btn.remove();
  };
}