const KEY = 'matjip_map_favorites_v2';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Ids saved in this browser; null when nothing can be read, for example in a private window. */
export function readFavorites(store: () => Store): Set<number> | null {
  try {
    const saved: unknown = JSON.parse(store().getItem(KEY) || '[]');
    return new Set(Array.isArray(saved) ? saved.filter((id): id is number => Number.isInteger(id)) : []);
  } catch (error) {
    return error instanceof SyntaxError ? new Set() : null;
  }
}

export function saveFavorites(store: () => Store, ids: Set<number>): void {
  try {
    store().setItem(KEY, JSON.stringify([...ids]));
  } catch {
    // Without storage the choice lasts for this visit.
  }
}

/** Replaces ids of entries that were merged into others. Returns the same set when there are none. */
export function withCurrentIds(ids: Set<number>, currentId: (id: number) => number | null): Set<number> {
  const next = new Set([...ids].map((id) => currentId(id) ?? id));
  return next.size === ids.size && [...next].every((id) => ids.has(id)) ? ids : next;
}

/** True for the event that the browser sends when another tab changes the favourites. */
export const isFavoritesEvent = (e: StorageEvent): boolean => e.key === KEY || e.key === null;
