import type { BookmarkStore } from './bookmarks';
import { loadSettings } from './settings';
import type { StorageAdapter } from './storage';
import { pickGroup } from './ui/groupMenu';

/** string = group id, null = no group, undefined = the user cancelled */
export async function chooseGroup(
  storage: StorageAdapter,
  store: BookmarkStore,
  anchor: Element,
): Promise<string | null | undefined> {
  if (!(await loadSettings(storage)).askGroupOnBookmark) return null;
  const { groups } = await store.load();
  if (groups.length === 0) return null;
  return pickGroup(anchor, [...groups].sort((a, b) => a.order - b.order));
}