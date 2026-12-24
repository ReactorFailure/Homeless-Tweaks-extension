import { createBookmarkStore } from '../bookmarks';
import { observeDom } from '../dom';
import type { StorageAdapter } from '../storage';
import { DEFAULT_SETTINGS, type Settings } from '../types';
import { createBookmarksSection } from './bookmarksSection';
import { findRoot, tagSections } from './sections';
import { injectStyles } from './styles';

const TOGGLE_LABEL = 'whatever bs roblox is recommending';

function createToggle(onClick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rht-toggle';
  btn.dataset.rhtOwn = '';
  btn.dataset.rhtRole = 'toggle';

  const caret = document.createElement('span');
  caret.className = 'rht-caret';
  caret.textContent = '▸';
  const label = document.createElement('span');
  label.textContent = TOGGLE_LABEL;

  btn.append(caret, label);
  btn.addEventListener('click', onClick);
  return btn;
}

function setHidden(el: HTMLElement, hidden: boolean): void {
  if (hidden && !el.hasAttribute('data-rht-hidden')) el.setAttribute('data-rht-hidden', '');
  if (!hidden && el.hasAttribute('data-rht-hidden')) el.removeAttribute('data-rht-hidden');
}

async function loadSettings(storage: StorageAdapter): Promise<Settings> {
  const saved = await storage.get<Partial<Settings>>('settings', {});
  return { ...DEFAULT_SETTINGS, ...saved };
}

/** Starts the homepage tweaks. Returns a function that stops them. */
export function startHomepage(storage: StorageAdapter): () => void {
  injectStyles();

  const store = createBookmarkStore(storage);
  const bookmarks = createBookmarksSection(store);

  let settings: Settings = DEFAULT_SETTINGS;
  let open = false;
  let toggle: HTMLButtonElement | null = null;
  let stopped = false;

  const apply = () => {
    if (stopped) return;
    const root = findRoot();
    if (!root) return;

    if (!root.hasAttribute('data-rht-root')) root.setAttribute('data-rht-root', '');

    const recommended = tagSections(root);
    const mode = settings.recommendedMode;

    // Un-hide anything that isn't (or is no longer) recommended
    for (const el of Array.from(root.children) as HTMLElement[]) {
      if (!recommended.includes(el)) setHidden(el, false);
    }
    const hide = mode === 'hidden' || (mode === 'dropdown' && !open);
    recommended.forEach((el) => setHidden(el, hide));

    // Dropdown toggle
    if (mode === 'dropdown' && recommended.length > 0) {
      if (!toggle) {
        toggle = createToggle(() => {
          open = !open;
          apply();
        });
      }
      if (toggle.parentElement !== root) root.appendChild(toggle); // position comes from CSS order
      toggle.setAttribute('aria-expanded', String(open));
    } else {
      toggle?.remove();
    }

        // Bookmarks section: always present
    if (bookmarks.el.parentElement !== root) root.appendChild(bookmarks.el);
  };

  const refreshBookmarks = () => {
    void bookmarks.refresh();
  };

  const unsubscribeSettings = storage.onChange?.(async (key) => {
    if (key !== 'settings') return;
    settings = await loadSettings(storage);
    apply();
  });
  const unsubscribeBookmarks = store.onChange(refreshBookmarks);

  let stopObserving: (() => void) | null = null;
  void loadSettings(storage).then((s) => {
    if (stopped) return;
    settings = s;
    stopObserving = observeDom(apply); // runs apply() now, then on DOM changes
    refreshBookmarks();
  });

  return () => {
    stopped = true;
    stopObserving?.();
    unsubscribeSettings?.();
    unsubscribeBookmarks();
    toggle?.remove();
    bookmarks.destroy();
  };
}