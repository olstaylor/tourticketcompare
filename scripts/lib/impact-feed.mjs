// Bulk Impact catalog feed (Impact Format XML, optionally .gz) as a replacement
// for per-event Catalogs API lookups, which are capped at 3,600 requests/hour.
// Each <Product> is turned into the same item shape the API returns, so the
// existing productCandidates()/exactPrice() matching is reused unchanged.
// Matching key: Unique_Merchant_SKU === the provider event ID we already store.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
function unescapeXml(value) {
  return value.replace(/&(?:amp|lt|gt|quot|apos);/g, (m) => ENTITIES[m]).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function tag(block, name) {
  const match = block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return match ? unescapeXml(match[1].trim()) : "";
}

// Impact Format product -> catalog-API item shape (only fields the matcher reads).
function productToItem(block) {
  const sku = tag(block, "Unique_Merchant_SKU");
  if (!sku) return null;
  const bullets = [];
  for (let i = 1; i <= 5; i += 1) {
    const value = tag(block, `Product_Bullet_Point_${i}`);
    if (value) bullets.push(value);
  }
  const labels = tag(block, "Labels");
  const price = tag(block, "Current_Price");
  return {
    Sku: sku,
    Name: tag(block, "Product_Name"),
    Url: tag(block, "Product_URL"),
    CurrentPrice: price === "" ? null : price,
    Currency: tag(block, "Currency"),
    Manufacturer: tag(block, "Manufacturer"),
    Category: tag(block, "Category"),
    ParentName: tag(block, "Parent_Name"),
    Text1: tag(block, "Text1").slice(0, 400),
    Text2: tag(block, "Text2"),
    Text3: tag(block, "Text3"),
    Bullets: bullets,
    Labels: labels ? labels.split(",").map((v) => v.trim()).filter(Boolean) : []
  };
}

// Streams the file so a 160 MB feed never sits in memory as one string.
async function parseFeedFile(file, wanted = null) {
  let input = fs.createReadStream(file);
  if (file.endsWith(".gz")) input = input.pipe(zlib.createGunzip());
  const items = new Map();
  let buffer = "";
  input.setEncoding?.("utf8");
  for await (const chunk of input) {
    buffer += typeof chunk === "string" ? chunk : chunk.toString("utf8");
    let end;
    while ((end = buffer.indexOf("</Product>")) !== -1) {
      const start = buffer.lastIndexOf("<Product>", end);
      if (start !== -1) {
        const item = productToItem(buffer.slice(start, end));
        if (item && (!wanted || wanted.has(item.Sku))) items.set(item.Sku, item);
      }
      buffer = buffer.slice(end + "</Product>".length);
    }
    if (buffer.length > 5_000_000) buffer = buffer.slice(-100_000);
  }
  return items;
}

// A local path is used as is. https:// and ftp:// are downloaded with curl
// (credentials via -u from env, never in the URL or the logs).
async function fetchFeedFile(source, env = process.env, lane = "", hints = {}) {
  if (!/^(https?|ftp):\/\//i.test(source)) return { file: source, cleanup: async () => {}, url: "" };
  if (/^ftp:\/\/[^/]+\/?$/i.test(source) || /^ftp:\/\/.*\/$/i.test(source)) source = await pickFtpFile(source, env, lane, hints);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "impact-feed-"));
  const file = path.join(dir, source.endsWith(".gz") ? "feed.xml.gz" : "feed.xml");
  const user = env[`IMPACT_FEED_${lane}_USER`] || "";
  const pass = env[`IMPACT_FEED_${lane}_PASS`] || "";
  const args = ["--silent", "--show-error", "--fail", "--location", "--max-time", "600", "--output", file];
  if (user) args.push("--user", `${user}:${pass}`);
  args.push(source);
  try {
    await execFileAsync("curl", args, { timeout: 620_000 });
  } catch (error) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw new Error(`feed download failed: ${String(error.stderr || error.message).replace(/\/\/[^@\s]*@/g, "//").slice(0, 200)}`);
  }
  return { file, url: source, cleanup: async () => fs.rmSync(dir, { recursive: true, force: true }) };
}

// FTP address given as a directory. Impact's FTP root holds one folder per brand
// (e.g. "TicketNetwork-Affiliate-Program/"); with a brandDir hint we step into it,
// then take the Impact Format catalog file ("*_IR.xml.gz") that matches fileHint.
// Anything ambiguous throws with the listing so the operator can set the path.
async function ftpList(dirUrl, env, lane) {
  const user = env[`IMPACT_FEED_${lane}_USER`] || "";
  const pass = env[`IMPACT_FEED_${lane}_PASS`] || "";
  const args = ["--silent", "--show-error", "--fail", "--list-only", "--max-time", "60"];
  if (user) args.push("--user", `${user}:${pass}`);
  args.push(dirUrl);
  const { stdout } = await execFileAsync("curl", args, { timeout: 70_000 });
  return stdout.split(/\r?\n/).map((v) => v.trim()).filter(Boolean);
}

async function pickFtpFile(dirUrl, env, lane, hints = {}) {
  let url = dirUrl;
  let names = await ftpList(url, env, lane);
  if (hints.brandDir && names.includes(hints.brandDir)) {
    url = `${dirUrl}${hints.brandDir}/`;
    names = await ftpList(url, env, lane);
  }
  console.error(`::notice::FTP listing of ${url.replace(/^ftp:\/\/[^/]+/, "")}: ${names.slice(0, 15).join(", ")}${names.length > 15 ? ` (+${names.length - 15} more)` : ""}`);
  let files = names.filter((v) => /\.(xml|xml\.gz|gz)$/i.test(v));
  const ir = files.filter((v) => /_IR\./i.test(v));
  if (ir.length) files = ir;
  if (hints.fileHint) {
    const hinted = files.filter((v) => v.toLowerCase().includes(hints.fileHint.toLowerCase()));
    if (hinted.length) files = hinted;
  }
  if (files.length !== 1) throw new Error(`FTP directory holds ${files.length} candidate feed files; set the full file path`);
  return url + files[0];
}

// When Impact last wrote the file, from the FTP server (null if unavailable).
// A feed can be days old; prices taken from it must carry that age, not "now".
async function feedModifiedAt(url, env, lane) {
  try {
    const user = env[`IMPACT_FEED_${lane}_USER`] || "";
    const pass = env[`IMPACT_FEED_${lane}_PASS`] || "";
    const args = ["--silent", "--show-error", "--head", "--max-time", "60"];
    if (user) args.push("--user", `${user}:${pass}`);
    args.push(url);
    const { stdout } = await execFileAsync("curl", args, { timeout: 70_000 });
    const match = stdout.match(/^Last-Modified:\s*(.+)$/im);
    const date = match ? new Date(match[1].trim()) : null;
    return date && !Number.isNaN(date.getTime()) ? date : null;
  } catch {
    return null;
  }
}

async function loadFeed(source, { env = process.env, lane = "", wanted = null, hints = {} } = {}) {
  const { file, cleanup, url } = await fetchFeedFile(source, env, lane, hints);
  try {
    console.error(`::notice::feed file ${path.basename(file)}: ${fs.statSync(file).size} bytes`);
    const items = await parseFeedFile(file, wanted);
    items.modifiedAt = url ? await feedModifiedAt(url, env, lane) : fs.statSync(file).mtime;
    return items;
  } finally {
    await cleanup();
  }
}

export { loadFeed, parseFeedFile, productToItem };
