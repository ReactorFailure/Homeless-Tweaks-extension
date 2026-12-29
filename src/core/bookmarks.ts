import type { StorageAdapter } from './storage';
import type { Bookmark, Group } from './types';

export interface BookmarkData {
  bookmarks: Record<string, Bookmark>; // keyed by placeId
  groups: Group[];
  /** Manual order of placeIds, first = shown first. Missing ones go last, newest first. */
  order: string[];
  infoCheckedAt?: number;
}

export const BOOKMARK_KEY = 'bookmarkData';

export interface NewBookmark {
  placeId: string;
  universeId?: string;
  name: string;
  thumb?: string;
  groupId?: string | null;
}

export function orderedBookmarks(data: BookmarkData): Bookmark[] {
  const seen = new Set<string>();
  const out: Bookmark[] = [];
  for (const id of data.order) {
    const b = data.bookmarks[id];
    if (b && !seen.has(id)) {
      seen.add(id);
      out.push(b);
    }
  }
  const rest = Object.values(data.bookmarks)
    .filter((b) => !seen.has(b.placeId))
    .sort((a, b) => b.addedAt - a.addedAt);
  return [...out, ...rest];
}

export function createBookmarkStore(storage: StorageAdapter) {
  const load = async (): Promise<BookmarkData> => {
    const d = await storage.get<Partial<BookmarkData>>(BOOKMARK_KEY, {});
    return {
      bookmarks: d.bookmarks ?? {},
      groups: d.groups ?? [],
      order: d.order ?? [],
      ...(d.infoCheckedAt !== undefined ? { infoCheckedAt: d.infoCheckedAt } : {}),
    };
  };
  const save = (d: BookmarkData) => storage.set(BOOKMARK_KEY, d);

  return {
    load,

    async has(placeId: string): Promise<boolean> {
      return placeId in (await load()).bookmarks;
    },

    async add(input: NewBookmark): Promise<void> {
      const data = await load();
      data.bookmarks[input.placeId] = {
        ...input,
        groupId: input.groupId ?? null,
        addedAt: Date.now(),
      };
      // new bookmarks go first
      data.order = [input.placeId, ...orderedBookmarks(data).map((b) => b.placeId).filter((id) => id !== input.placeId)];
      await save(data);
    },

    async remove(placeId: string): Promise<void> {
      const data = await load();
      delete data.bookmarks[placeId];
      data.order = data.order.filter((id) => id !== placeId);
      await save(data);
    },

    /** Apply fresh names/thumbnails (keyed by universeId) and record that we checked. */
    async applyInfo(fresh: Map<string, { name: string; thumb?: string }>): Promise<void> {
      const data = await load();
      for (const b of Object.values(data.bookmarks)) {
        const f = b.universeId ? fresh.get(b.universeId) : undefined;
        if (!f) continue;
        if (f.name) b.name = f.name;
        if (f.thumb) b.thumb = f.thumb;
      }
      data.infoCheckedAt = Date.now();
      await save(data);
    },

    /** Move a game to `groupId`, placing it before `beforePlaceId` (or last if null). */
    async moveBookmark(
      placeId: string,
      groupId: string | null,
      beforePlaceId: string | null,
    ): Promise<void> {
      const data = await load();
      const b = data.bookmarks[placeId];
      if (!b) return;
      const order = orderedBookmarks(data)
        .map((x) => x.placeId)
        .filter((id) => id !== placeId);
      const i = beforePlaceId ? order.indexOf(beforePlaceId) : -1;
      if (i === -1) order.push(placeId);
      else order.splice(i, 0, placeId);
      b.groupId = groupId;
      data.order = order;
      await save(data);
    },

    async addGroup(name: string, color: string): Promise<string> {
      const data = await load();
      const id = crypto.randomUUID();
      const order = data.groups.reduce((max, g) => Math.max(max, g.order), -1) + 1;
      data.groups.push({ id, name, color, order });
      await save(data);
      return id;
    },

    async updateGroup(id: string, patch: { name?: string; color?: string }): Promise<void> {
      const data = await load();
      const g = data.groups.find((x) => x.id === id);
      if (!g) return;
      if (patch.name !== undefined) g.name = patch.name;
      if (patch.color !== undefined) g.color = patch.color;
      await save(data);
    },

    /** Deleting a group keeps its games; they move to "Ungrouped". */
    async deleteGroup(id: string): Promise<void> {
      const data = await load();
      data.groups = data.groups.filter((g) => g.id !== id);
      for (const b of Object.values(data.bookmarks)) {
        if (b.groupId === id) b.groupId = null;
      }
      await save(data);
    },

    async reorderGroups(idsInOrder: string[]): Promise<void> {
      const data = await load();
      const pos = new Map(idsInOrder.map((id, i) => [id, i]));
      for (const g of data.groups) {
        const p = pos.get(g.id);
        if (p !== undefined) g.order = p;
      }
      await save(data);
    },

    async setGroup(placeId: string, groupId: string | null): Promise<void> {
      const data = await load();
      const b = data.bookmarks[placeId];
      if (!b) return;
      b.groupId = groupId;
      await save(data);
    },

    /** Calls `cb` whenever bookmark data changes (this tab or any other). */
    onChange(cb: () => void): () => void {
      return storage.onChange?.((key) => key === BOOKMARK_KEY && cb()) ?? (() => {});
    },
  };
}

export type BookmarkStore = ReturnType<typeof createBookmarkStore>;