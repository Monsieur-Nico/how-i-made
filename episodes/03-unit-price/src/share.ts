/** Packs <-> the page's query string, so a comparison can be shared as a link: ?p=2.40_500g&p=6.00_3x150g */
import { UNITS, type Pack, type Unit } from "./compare";

const PATTERN = /^(\d+(?:\.\d{1,2})?)_(?:(\d+)x)?(\d+(?:\.\d+)?)([a-z]+)$/;

export function packsToSearch(packs: Pack[]): string {
  const params = packs
    .filter((p) => p.priceCents > 0 && p.size > 0)
    .map((p) => `p=${(p.priceCents / 100).toFixed(2)}_${p.count > 1 ? `${p.count}x` : ""}${p.size}${p.unit}`);
  return params.length ? `?${params.join("&")}` : "";
}

export function packsFromSearch(search: string): Pack[] | null {
  const packs = new URLSearchParams(search).getAll("p").flatMap((value): Pack[] => {
    const m = PATTERN.exec(value);
    if (!m || !(m[4]! in UNITS)) return [];
    const priceCents = Math.round(Number(m[1]) * 100);
    const size = Number(m[3]);
    const count = m[2] ? Number(m[2]) : 1;
    if (priceCents <= 0 || size <= 0 || count < 1) return [];
    return [{ priceCents, size, unit: m[4] as Unit, count }];
  });
  return packs.length ? packs : null;
}
