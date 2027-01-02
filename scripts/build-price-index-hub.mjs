#!/usr/bin/env node
// Builds the lasting US Tour Price Index page, its charts and its CSV downloads from the
// figures.json of every PUBLISHED monthly edition. No database and no new numbers.
//   npm run index-hub:build   write the files
//   npm run index-hub:check   fail if a file is out of date (runs in CI)
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { splitDocument } from "./lib/content-markdown.mjs";
import { PRICE_INDEX_SLUG_PREFIX } from "./lib/price-index.mjs";
import { HUB_SLUG, chartFileName, renderByMonthCsv, renderByTourCsv, renderDirectionChart, renderHubPost, renderMoversChart, sortEditions } from "./lib/price-index-hub.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function loadEditions(root = ROOT) {
  const dir = path.join(root, "content/blog");
  const editions = [];
  for (const name of readdirSync(dir)) {
    if (!name.startsWith(`${PRICE_INDEX_SLUG_PREFIX}-`) || !name.endsWith(".md")) continue;
    const { frontMatter } = splitDocument(readFileSync(path.join(dir, name), "utf8"));
    if (String(frontMatter.status) !== "published") continue;
    const slug = name.slice(0, -3);
    const figuresPath = path.join(root, "reports/data-stories", slug, "figures.json");
    if (!existsSync(figuresPath)) throw new Error(`price-index-hub: ${slug} is published but ${figuresPath} is missing`);
    editions.push({ slug, issue: String(frontMatter.title).replace(/^US Tour Price Index, /, ""), figures: JSON.parse(readFileSync(figuresPath, "utf8")) });
  }
  return sortEditions(editions);
}

export function build(root = ROOT) {
  const editions = loadEditions(root);
  const hubPath = path.join(root, "content/blog", `${HUB_SLUG}.md`);
  const existing = existsSync(hubPath) ? splitDocument(readFileSync(hubPath, "utf8")).frontMatter : null;
  const files = {
    [`content/blog/${HUB_SLUG}.md`]: renderHubPost(editions, existing),
    "public/downloads/us-tour-price-index-by-month.csv": renderByMonthCsv(editions),
    "public/downloads/us-tour-price-index-by-tour.csv": renderByTourCsv(editions)
  };
  for (const edition of editions) {
    files[`public/downloads/charts/${chartFileName(edition, "direction")}`] = renderDirectionChart(edition);
    files[`public/downloads/charts/${chartFileName(edition, "movers")}`] = renderMoversChart(edition);
  }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  let bad = 0;
  for (const [name, text] of Object.entries(build())) {
    const file = path.join(ROOT, name);
    if (check) {
      if (!existsSync(file) || readFileSync(file, "utf8") !== text) {
        console.error(`[index-hub] ${name} is out of date; run npm run index-hub:build`);
        bad += 1;
      }
    } else {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, text);
    }
  }
  if (bad) process.exit(1);
  console.log(check ? "[index-hub] OK" : "[index-hub] written");
}
