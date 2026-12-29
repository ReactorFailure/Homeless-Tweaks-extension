async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'omit' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

/** placeId → universeId. Needed for hover icons on homepage tiles later. */
export async function placeToUniverse(placeId: string): Promise<string> {
  const r = await getJson<{ universeId: number }>(
    `https://apis.roblox.com/universes/v1/places/${placeId}/universe`,
  );
  return String(r.universeId);
}

export async function fetchGameInfo(
  universeId: string,
): Promise<{ name: string; thumb?: string }> {
  const [games, icons] = await Promise.all([
    getJson<{ data: { name: string }[] }>(
      `https://games.roblox.com/v1/games?universeIds=${universeId}`,
    ),
    getJson<{ data: { imageUrl?: string }[] }>(
      `https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeId}&size=256x256&format=Png&returnPolicy=PlaceHolder`,
    ).catch(() => ({ data: [] as { imageUrl?: string }[] })),
  ]);

  const name = games.data[0]?.name;
  if (!name) throw new Error(`No game found for universe ${universeId}`);
  const thumb = icons.data[0]?.imageUrl;
  return thumb ? { name, thumb } : { name };
}

export interface GameStats {
  playing: number;
  up: number;
  down: number;
}

/** Live stats for many universes (batched, 50 per request). */
export async function fetchStats(universeIds: string[]): Promise<Map<string, GameStats>> {
  const out = new Map<string, GameStats>();
  for (let i = 0; i < universeIds.length; i += 50) {
    const ids = universeIds.slice(i, i + 50).join(',');
    const [games, votes] = await Promise.all([
      getJson<{ data: { id: number; playing: number }[] }>(
        `https://games.roblox.com/v1/games?universeIds=${ids}`,
      ),
      getJson<{ data: { id: number; upVotes: number; downVotes: number }[] }>(
        `https://games.roblox.com/v1/games/votes?universeIds=${ids}`,
      ).catch(() => ({ data: [] as { id: number; upVotes: number; downVotes: number }[] })),
    ]);
    const v = new Map(votes.data.map((x) => [String(x.id), x]));
    for (const g of games.data) {
      const vote = v.get(String(g.id));
      out.set(String(g.id), {
        playing: g.playing,
        up: vote?.upVotes ?? 0,
        down: vote?.downVotes ?? 0,
      });
    }
  }
  return out;
}

export interface GameInfo {
  name: string;
  thumb?: string;
}

/** Current name + icon for many universes (batched, 50 per request). */
export async function fetchGameInfos(universeIds: string[]): Promise<Map<string, GameInfo>> {
  const out = new Map<string, GameInfo>();
  for (let i = 0; i < universeIds.length; i += 50) {
    const ids = universeIds.slice(i, i + 50).join(',');
    const [games, icons] = await Promise.all([
      getJson<{ data: { id: number; name: string }[] }>(
        `https://games.roblox.com/v1/games?universeIds=${ids}`,
      ),
      getJson<{ data: { targetId: number; state?: string; imageUrl?: string }[] }>(
        `https://thumbnails.roblox.com/v1/games/icons?universeIds=${ids}&size=256x256&format=Png&returnPolicy=PlaceHolder`,
      ).catch(() => ({ data: [] as { targetId: number; state?: string; imageUrl?: string }[] })),
    ]);

    // Only trust finished thumbnails, so a "pending" placeholder never overwrites a good one.
    const thumbs = new Map<string, string>();
    for (const t of icons.data) {
      if (t.state === 'Completed' && t.imageUrl?.startsWith('https://')) {
        thumbs.set(String(t.targetId), t.imageUrl);
      }
    }
    for (const g of games.data) {
      const thumb = thumbs.get(String(g.id));
      out.set(String(g.id), thumb ? { name: g.name, thumb } : { name: g.name });
    }
  }
  return out;
}