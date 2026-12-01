// 比べっこ雑学のエンジン（ブラウザでも Node でも動く）
// ルールは design/PLAN.md の「比べっこのルール」を参照。

export const RATIO_MIN = 1.5;
export const RATIO_MAX = 10000;

/** 比を丸める。approx（幅のある数字）が入るときは粗く丸める */
export function roundRatio(r, approx = false) {
  if (approx) {
    if (r < 10) return Math.max(2, Math.round(r));
    return roundSig(r, 1);
  }
  if (r < 10) return Math.round(r * 2) / 2;
  return roundSig(r, 2);
}

export function roundSig(x, digits) {
  if (x === 0) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - digits + 1);
  return Math.round(x / p) * p;
}

const BIG_UNITS = [
  [1e20, "垓"], [1e16, "京"], [1e12, "兆"], [1e8, "億"], [1e4, "万"],
];

/** 日本語の大きな数の書き方にする（例: 12000 → "1万2000"）。sig は有効数字 */
export function formatJa(x, sig = 3) {
  let n = roundSig(x, sig);
  if (n < 10000) {
    // 小数の誤差を消す
    const s = Number(n.toPrecision(sig)).toString();
    return s;
  }
  for (const [base, label] of BIG_UNITS) {
    if (n >= base) {
      const head = Math.floor(n / base + 1e-9);
      const rest = n - head * base;
      // 垓より大きい単位（𥝱など）は表示できない機械が多いので、「1万9000垓」のように書く
      const headStr = head >= 10000 ? formatJa(head, sig) : String(head);
      const restStr = rest >= 1 ? formatJa(rest, sig) : "";
      // 上の位だけで有効数字が足りるときは下を省く
      if (head >= Math.pow(10, sig - 1) || restStr === "") return `${headStr}${label}`;
      return `${headStr}${label}${restStr}`;
    }
  }
  return String(n);
}

/** 材料の数字を、子どもにわかる単位で書く */
export function formatValue(m) {
  const v = m.value;
  switch (m.kind) {
    case "length":
      if (v >= 1000) return `${formatJa(v / 1000)}km`;
      if (v < 1) return `${formatJa(v * 100)}cm`;
      return `${formatJa(v)}m`;
    case "mass":
      if (v >= 1000) return `${formatJa(v / 1000)}トン`;
      if (v < 1) return `${formatJa(v * 1000)}g`;
      return `${formatJa(v)}kg`;
    case "speed":
      return `時速${formatJa(v)}km`;
    case "area":
      if (v >= 1e6) return `${formatJa(v / 1e6)}km²`;
      return `${formatJa(v)}m²`;
    case "energy":
      return `${formatJa(v)}kcal`;
    default:
      return `${formatJa(v)}${m.unit}`;
  }
}

/** 2つの材料を比べられるか。比べられるなら比を返す */
export function pairRatio(a, b) {
  if (a.kind !== b.kind || a.id === b.id || !(a.value > b.value)) return null;
  const r = a.value / b.value;
  if (r < RATIO_MIN || r > RATIO_MAX) return null;
  return r;
}

/** 比べっこの文を作る */
export function describe(a, b) {
  const r = pairRatio(a, b);
  if (r == null) return null;
  const approx = !!(a.approx || b.approx);
  const n = roundRatio(r, approx);
  const nText = formatJa(n, approx ? 1 : 2);
  const per100 = a.kind === "energy";
  // \u200B は「ここで改行してよい」印。「約130頭分！」などは1かたまりのまま
  const Z = "\u200B";
  const lead = per100 ? `${a.name}${Z}100gの${Z}エネルギーは` : `${a.name}の${Z}${a.dim}は`;
  const useBai = a.kind === "speed" || a.kind === "energy";
  const punch = useBai
    ? `${b.name}${per100 ? `${Z}100g` : ""}の${Z}約${nText}倍！`
    : `${b.name}${Z}約${nText}${b.counter}分！`;
  return {
    kind: a.kind,
    ratio: r,
    rounded: n,
    approx,
    lead,
    punch,
    details: [
      { name: a.name, dim: a.dim, value: formatValue(a), note: a.note ?? "" },
      { name: b.name, dim: b.dim, value: formatValue(b), note: b.note ?? "" },
    ],
    sources: [a.source, b.source],
    ids: [a.id, b.id],
  };
}

/** すべての比べられる組み合わせを数える（検証用） */
export function allPairs(materials) {
  const out = [];
  for (const a of materials) for (const b of materials) {
    if (pairRatio(a, b) != null) out.push([a, b]);
  }
  return out;
}

/**
 * ランダムに1つ比べっこを作る。
 * かたよらないように「種類 → グループ → 材料」の順に選ぶ。
 */
export function randomComparison(materials, rand = Math.random) {
  const byKind = new Map();
  for (const m of materials) {
    if (!byKind.has(m.kind)) byKind.set(m.kind, []);
    byKind.get(m.kind).push(m);
  }
  const kinds = [...byKind.keys()];
  for (let tries = 0; tries < 50; tries++) {
    const list = byKind.get(kinds[Math.floor(rand() * kinds.length)]);
    const a = pickByGroup(list, rand);
    const partners = list.filter((b) => pairRatio(a, b) != null);
    if (partners.length === 0) continue;
    const b = pickByGroup(partners, rand);
    return describe(a, b);
  }
  return null;
}

function pickByGroup(list, rand) {
  const groups = [...new Set(list.map((m) => m.group))];
  const g = groups[Math.floor(rand() * groups.length)];
  const inGroup = list.filter((m) => m.group === g);
  return inGroup[Math.floor(rand() * inGroup.length)];
}
