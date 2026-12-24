import type { StorageAdapter } from './storage';
import { DEFAULT_SETTINGS, type Settings } from './types';

export async function loadSettings(storage: StorageAdapter): Promise<Settings> {
  const saved = await storage.get<Partial<Settings>>('settings', {});
  return { ...DEFAULT_SETTINGS, ...saved };
}