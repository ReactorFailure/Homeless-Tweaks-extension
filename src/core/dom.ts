/** Resolve when `selector` exists (or reject after timeout). */
export function waitForElement<T extends Element = Element>(
  selector: string,
  timeoutMs = 15000,
  root: ParentNode = document,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const found = root.querySelector<T>(selector);
    if (found) return resolve(found);

    const obs = new MutationObserver(() => {
      const el = root.querySelector<T>(selector);
      if (el) {
        obs.disconnect();
        clearTimeout(timer);
        resolve(el);
      }
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
    const timer = setTimeout(() => {
      obs.disconnect();
      reject(new Error(`Timed out waiting for ${selector}`));
    }, timeoutMs);
  });
}

/** Run `fn` now and again whenever the DOM changes (debounced to one frame). */
export function observeDom(fn: () => void): () => void {
  let scheduled = false;
  const run = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      fn();
    });
  };
  const obs = new MutationObserver(run);
  obs.observe(document.body, { childList: true, subtree: true });
  run();
  return () => obs.disconnect();
}

/** Fires `cb` on SPA navigations (pushState/replaceState/back/forward). */
export function onUrlChange(cb: (url: string) => void): void {
  let last = location.href;
  const check = () => {
    if (location.href !== last) {
      last = location.href;
      cb(last);
    }
  };
  for (const m of ['pushState', 'replaceState'] as const) {
    const orig = history[m];
    history[m] = function (...args: Parameters<typeof orig>) {
      const r = orig.apply(this, args);
      check();
      return r;
    };
  }
  window.addEventListener('popstate', check);
  setInterval(check, 500); // safety net: content scripts run in an isolated world
}

export function injectCss(id: string, css: string): void {
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = css;
  document.head.appendChild(style);
}

export function currentTheme(): 'dark' | 'light' {
  if (document.querySelector('.dark-theme')) return 'dark';
  if (document.querySelector('.light-theme')) return 'light';
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.body).backgroundColor);
  if (m) {
    const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
    return lum < 128 ? 'dark' : 'light';
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}