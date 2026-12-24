import type { StorageAdapter } from '../core/storage';

export const extensionStorage: StorageAdapter = {
  async get<T>(key: string, fallback: T) {
    const res = await browser.storage.local.get(key);
    return (res[key] as T) ?? fallback;
  },
  async set<T>(key: string, value: T) {
    await browser.storage.local.set({ [key]: value });
  },
  onChange(cb) {
    const listener = (changes: Record<string, unknown>) => {
      Object.keys(changes).forEach(cb);
    };
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  },
};