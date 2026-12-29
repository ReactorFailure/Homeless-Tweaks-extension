import { extensionStorage } from '../../adapters/extensionStorage';
import { loadSettings } from '../../core/settings';
import type { RecommendedMode, Settings, ThemeSetting } from '../../core/types';

const root = document.documentElement;
const toast = document.querySelector<HTMLElement>('#toast')!;
let toastTimer = 0;

function flash(): void {
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 1200);
}

async function applyTheme(settings: Settings): Promise<void> {
  let theme: string = settings.theme;
  if (theme === 'auto') {
    const seen = await extensionStorage.get<string | null>('robloxTheme', null);
    theme =
      seen === 'light' || seen === 'dark'
        ? seen
        : matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
  }
  root.dataset.theme = theme;
}

(async () => {
  root.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

  const settings = await loadSettings(extensionStorage);

  const version = document.querySelector<HTMLElement>('#version');
  if (version) version.textContent = `v${browser.runtime.getManifest().version}`;

  await applyTheme(settings);

  const radios = (name: string) =>
    document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`);
  radios('mode').forEach((r) => (r.checked = r.value === settings.recommendedMode));
  radios('theme').forEach((r) => (r.checked = r.value === settings.theme));
  const ask = document.querySelector<HTMLInputElement>('#ask')!;
  ask.checked = settings.askGroupOnBookmark;

  const save = async () => {
    await extensionStorage.set('settings', settings);
    await applyTheme(settings);
    flash();
  };

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement)) return;
    if (t.name === 'mode') settings.recommendedMode = t.value as RecommendedMode;
    else if (t.name === 'theme') settings.theme = t.value as ThemeSetting;
    else if (t.id === 'ask') settings.askGroupOnBookmark = t.checked;
    else return;
    void save();
  });

  // follow the Roblox theme live while this page is open
  extensionStorage.onChange?.((key) => {
    if (key === 'robloxTheme') void applyTheme(settings);
  });
})();