import { detectPage, placeIdFromUrl } from '../core/pages';
import { onUrlChange } from '../core/dom';
import { startHomepage } from '../core/homepage';
import { startGamePage } from '../core/gamePage';
import { extensionStorage } from '../adapters/extensionStorage';
import { startTileButtons } from '../core/tileButton';

export default defineContentScript({
  matches: ['https://*.roblox.com/*'],
  runAt: 'document_idle',

  main() {
    let currentKey: string | null = null;
    let stop: (() => void) | null = null;

    const route = () => {
      const page = detectPage();
      const key = page === 'game' ? `game:${placeIdFromUrl(location.href)}` : page;
      if (key === currentKey) return;
      currentKey = key;

      stop?.();
      stop = null;

      if (page === 'home') stop = startHomepage(extensionStorage);
      else if (page === 'game') stop = startGamePage(extensionStorage);
    };

    route();
    onUrlChange(route);
    startTileButtons(extensionStorage);
  },
});