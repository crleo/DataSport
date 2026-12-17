import { MET_CATEGORIES, MET_COMPENDIUM, type MetActivityItem } from "./met-compendium-data";

export { MET_CATEGORIES, MET_COMPENDIUM, type MetActivityItem };

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Accent-insensitive full-text search across the 513 MET activities. */
export function searchMetCompendium(
  query: string,
  category?: string | null,
  limit = 40
): MetActivityItem[] {
  const q = normalize(query.trim());
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  const filtered = MET_COMPENDIUM.filter((item) => {
    if (category && item.category !== category) return false;
    if (tokens.length === 0) return true;
    const hay = normalize(`${item.label} ${item.category} ${item.code}`);
    return tokens.every((t) => hay.includes(t));
  });

  return filtered.slice(0, limit);
}
