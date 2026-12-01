// data/ の JSON をまとめて読みこむ
import { readdirSync, readFileSync } from "node:fs";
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
export const strip = ({ __file, ...rest }) => rest;
