import { createBookmarkStore } from '../bookmarks';
import { injectCss, observeDom } from '../dom';
import { BOOKMARK_FILLED, BOOKMARK_OUTLINE } from '../icons';
import { placeIdFromUrl } from '../pages';
import { fetchGameInfo, placeToUniverse } from '../robloxApi';
import type { StorageAdapter } from '../storage';
import { chooseGroup } from '../groupChoice';

const SEL = {
  follow: 'li.game-follow-button-container',
  followLink: '#toggle-game-follow',
};

const CSS = `
.rht-bookmark-li{
  --rht-icon:22px;
  --rht-label:12px;
  list-style:none;flex:0 0 auto;padding:0 4px;text-align:center;
}
.rht-bookmark-btn{
  display:flex;flex-direction:column;align-items:center;gap:3px;
  margin:0 auto;padding:0;border:0;background:none;
  color:inherit;font:inherit;cursor:pointer;
}
.rht-bookmark-icon{width:var(--rht-icon);height:var(--rht-icon)}
.rht-bookmark-icon svg{display:block;width:100%;height:100%}
.rht-bookmark-label{font-size:var(--rht-label);font-weight:400;line-height:1.2}
.rht-bookmark-btn[aria-pressed="true"] .rht-bookmark-icon{color:#3b82f6}
`;

function createButton(onClick: () => void) {
  const li = document.createElement('li');
  li.className = 'rht-bookmark-li';
  li.dataset.rhtOwn = '';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rht-bookmark-btn';

  const icon = document.createElement('div');
  icon.className = 'rht-bookmark-icon';

  const label = document.createElement('div');
  label.className = 'rht-bookmark-label'; // reuse Roblox's label styling
  label.textContent = 'Bookmark';

  btn.append(icon, label);
  li.append(btn);
  btn.addEventListener('click', onClick);

  const setActive = (on: boolean) => {
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Remove bookmark' : 'Bookmark this game';
    icon.innerHTML = on ? BOOKMARK_FILLED : BOOKMARK_OUTLINE; // static constants, no user data
  };
  setActive(false);

  return { li, btn, setActive };
}

export function startGamePage(storage: StorageAdapter): () => void {
  const placeId = placeIdFromUrl(location.href);
  if (!placeId) return () => {};

  injectCss('rht-game-styles', CSS);
  const store = createBookmarkStore(storage);
  let busy = false;
  let active = false;

  const refresh = async () => {
    active = await store.has(placeId);
    button.setActive(active);
  };

    const onClick = async () => {
    if (busy) return;
    busy = true;
    try {
      const adding = !active;
      let groupId: string | null = null;
      if (adding) {
        const picked = await chooseGroup(storage, store, button.btn);
        if (picked === undefined) return; // cancelled; `finally` still resets busy
        groupId = picked;
      }
      active = adding;
      button.setActive(adding); // optimistic
      if (adding) {
        const universeId =
          document.querySelector<HTMLElement>(SEL.followLink)?.dataset.universeId ??
          (await placeToUniverse(placeId));
        const info = await fetchGameInfo(universeId);
        await store.add({
          placeId,
          universeId,
          name: info.name,
          groupId,
          ...(info.thumb ? { thumb: info.thumb } : {}),
        });
      } else {
        await store.remove(placeId);
      }
    } catch (err) {
      console.error('[RHT] bookmark failed', err);
      await refresh(); // revert the icon
    } finally {
      busy = false;
    }
  };

  const button = createButton(() => void onClick());

  const mount = () => {
    const follow = document.querySelector<HTMLElement>(SEL.follow);
    if (!follow) return;
    if (follow.previousElementSibling === button.li) return; // already in place
    follow.before(button.li);
    void refresh();
  };

  const stopObserving = observeDom(mount);
  const unsubscribe = store.onChange(() => void refresh());

  return () => {
    stopObserving();
    unsubscribe();
    button.li.remove();
  };
}