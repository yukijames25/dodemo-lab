// 出典ページを取得して「比べやすい文字列」に変換する共通モジュール。
// - 取得は curl を使う（プロキシ設定をそのまま使え、古い TLS のサイトにも対応できるため）
// - HTML はタグを消し、PDF は pdftotext でテキスト化する
// - 一度取ったページは .cache/ に保存し、何度も取りに行かない
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CACHE = join(ROOT, ".cache", "sources");
const OPENSSL_CONF = join(ROOT, "scripts", "openssl-legacy.cnf");

/** URL の中身（バイト列）と Content-Type を返す。キャッシュあり。 */
export function fetchRaw(url, { noCache = false } = {}) {
  mkdirSync(CACHE, { recursive: true });
  const key = createHash("sha1").update(url).digest("hex");
  const bodyPath = join(CACHE, key + ".body");
  const headPath = join(CACHE, key + ".head");
  if (!noCache && existsSync(bodyPath) && existsSync(headPath)) {
    return { body: readFileSync(bodyPath), headers: readFileSync(headPath, "utf8") };
  }
  const body = execFileSync(
    "curl",
    ["-sSL", "--compressed", "-m", "60", "-A", "Mozilla/5.0 (dodemo-lab source checker)",
     "-D", headPath, "-o", "-", url],
    { env: { ...process.env, OPENSSL_CONF }, maxBuffer: 200 * 1024 * 1024 },
  );
  const headers = readFileSync(headPath, "utf8");
  const status = [...headers.matchAll(/^HTTP\/[\d.]+ (\d+)/gm)].pop()?.[1];
  if (!status || Number(status) >= 400) {
    throw new Error(`HTTP ${status ?? "?"}: ${url}`);
  }
  writeFileSync(bodyPath, body);
  return { body, headers };
}

function detectCharset(headers, body) {
  const fromHeader = [...headers.matchAll(/content-type:[^\n]*charset=([\w-]+)/gi)].pop()?.[1];
  if (fromHeader) return fromHeader.toLowerCase();
  const head = body.subarray(0, 4096).toString("latin1");
  const fromMeta = head.match(/charset=["']?([\w-]+)/i)?.[1];
  return (fromMeta ?? "utf-8").toLowerCase();
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", times: "×", deg: "°" };

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<rt>[\s\S]*?<\/rt>/gi, "") // ふりがな部分は消す
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m);
}

/** 出典ページを「人が読む文字」だけのテキストにして返す */
export function fetchText(url, opts) {
  const { body, headers } = fetchRaw(url, opts);
  const isPdf = /content-type:\s*application\/pdf/i.test(headers) || body.subarray(0, 5).toString() === "%PDF-";
  if (isPdf) {
    return execFileSync("pdftotext", ["-layout", "-", "-"], { input: body, maxBuffer: 200 * 1024 * 1024 }).toString("utf8");
  }
  const charset = detectCharset(headers, body);
  const label = /shift|sjis|x-sjis/.test(charset) ? "shift_jis" : /euc/.test(charset) ? "euc-jp" : charset;
  // サーバーが文字コードをまちがえて伝えることがあるので、文字化け（�）がいちばん少ないものを選ぶ
  const candidates = [...new Set([label, "utf-8", "shift_jis", "euc-jp"])];
  let best = null;
  for (const enc of candidates) {
    let html;
    try { html = new TextDecoder(enc).decode(body); } catch { continue; }
    const bad = (html.match(/�/g) ?? []).length;
    if (!best || bad < best.bad) best = { html, bad };
    if (bad === 0) break;
  }
  return htmlToText(best?.html ?? body.toString("utf8"));
}

/** 比べるための正規化：全角半角をそろえ、空白と区切りの記号を消す */
export function normalize(s) {
  return s.normalize("NFKC").replace(/[\s,、，]/g, "").toLowerCase();
}

/** 出典ページに quote（原文の抜き出し）が含まれているか */
export function quoteFound(url, quote, opts) {
  const text = fetchText(url, opts);
  return normalize(text).includes(normalize(quote));
}
