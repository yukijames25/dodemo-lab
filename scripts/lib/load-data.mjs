// data/ の JSON をまとめて読みこむ
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function readDir(sub) {
  const dir = join(ROOT, "data", sub);
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .flatMap((f) => {
      const items = JSON.parse(readFileSync(join(dir, f), "utf8"));
      if (!Array.isArray(items)) throw new Error(`${sub}/${f} が配列ではありません`);
      return items.map((x) => ({ ...x, __file: `${sub}/${f}` }));
    });
}

export function loadTrivia() { return readDir("trivia"); }
export function loadMaterials() { return readDir("materials"); }
/** data/rarity/*.json（{ id: "N" | "R" | "SR" | "SSR" }）をまとめて1つにする */
export function loadRarity() {
  const dir = join(ROOT, "data", "rarity");
  if (!existsSync(dir)) return {};
  const all = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    Object.assign(all, JSON.parse(readFileSync(join(dir, f), "utf8")));
  }
  return all;
}
/** data/news.json（「新発見」のお知らせ）。なければ空 */
export function loadNews() {
  const p = join(ROOT, "data", "news.json");
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : [];
}
export const strip = ({ __file, ...rest }) => rest;
