import { currentTheme, onUrlChange } from './dom';
import { startGamePage } from './gamePage';
import { startHomepage } from './homepage';
import { detectPage, placeIdFromUrl } from './pages';
import type { StorageAdapter } from './storage';
import { startTileButtons } from './tileButton';

export function startApp(storage: StorageAdapter): void {
  let lastTheme: string | null = null;
  const syncTheme = () => {
    const t = currentTheme();
    if (t === lastTheme) return;
    lastTheme = t;
    void storage.set('robloxTheme', t);
  };
  syncTheme();
  window.setInterval(syncTheme, 5000);
  
  startTileButtons(storage);

  let currentKey: string | null = null;
  let stop: (() => void) | null = null;

  const route = () => {
    const page = detectPage();
    const key = page === 'game' ? `game:${placeIdFromUrl(location.href)}` : page;
    if (key === currentKey) return;
    currentKey = key;

    stop?.();
    stop = null;

    if (page === 'home') stop = startHomepage(storage);
    else if (page === 'game') stop = startGamePage(storage);
  };

  route();
  onUrlChange(route);
}