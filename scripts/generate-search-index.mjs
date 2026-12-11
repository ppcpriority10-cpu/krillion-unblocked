#!/usr/bin/env node
/**
 * generate-search-index.mjs
 *
 * Builds the stripped search projection `src/data/search-index.ts` from the
 * prompt bank. The projection contains ONLY { id, text, category } per
 * prompt — answer lists are NEVER copied into the index, the search results,
 * or the search bundle.
 *
 * Usage:
 *   node scripts/generate-search-index.mjs [bank-path]
 *
 *   bank-path defaults to src/data/prompts-bank.json (the live bank).
 *   Pass a different JSON path to generate from another bank file, e.g. a
 *   staged bank before it is swapped in.
 *
 * Regenerate with no arguments after every bank swap:
 *   node scripts/generate-search-index.mjs
 *
 * Input shape: a JSON array of prompts, each with string `id`, `text` and
 * `category` (extra fields such as answer lists are ignored, never copied).
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_BANK = join(ROOT, "src", "data", "prompts-bank.json");
const OUT = join(ROOT, "src", "data", "search-index.ts");

const bankPath = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_BANK;
const isDefaultBank = bankPath === DEFAULT_BANK;

const raw = JSON.parse(readFileSync(bankPath, "utf8"));
if (!Array.isArray(raw)) {
  console.error(`Expected a JSON array of prompts in ${bankPath}`);
  process.exit(1);
}

const seen = new Set();
const prompts = [];
let skipped = 0;
let duplicates = 0;

for (const entry of raw) {
  if (
    !entry ||
    typeof entry.id !== "string" ||
    typeof entry.text !== "string" ||
    typeof entry.category !== "string" ||
    !entry.id.trim() ||
    !entry.text.trim() ||
    !entry.category.trim()
  ) {
    skipped += 1;
    continue;
  }
  if (seen.has(entry.id)) {
    duplicates += 1;
    continue;
  }
  seen.add(entry.id);
  // Stripped projection: id + text + category ONLY. Answer data is dropped here.
  prompts.push({ id: entry.id, text: entry.text, category: entry.category });
}

prompts.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const generatedAt = new Date().toISOString();
const categories = [...new Set(prompts.map((p) => p.category))].sort();
const provisional = !isDefaultBank;

const provisionalNote = provisional
  ? ` *
 * PROVISIONAL INDEX — generated from the OLD bank file only (the 2,555
 * prompts that will be merged with the v2 pack), NOT from the merged bank.
 * After the merged bank (old prompts + v2 pack, deduped) lands in
 * src/data/prompts-bank.json, REGENERATE with:
 *   node scripts/generate-search-index.mjs
 * (no arguments — it reads the live bank by default). Dedupe may drop a
 * few prompts, so the count below will change.
`
  : ` * Regenerate after any bank change with:
 *   node scripts/generate-search-index.mjs
`;

const header = `/**
 * GENERATED FILE — do not edit by hand.
 *
 * Search index for Krillion Unblocked: a stripped projection of the prompt
 * bank containing ONLY { id, text, category } per prompt. Answer lists are
 * never included here, so they never enter the search bundle or results.
 * Guess questions and the Word Hunt wordlist are NOT in this file (the
 * wordlist is Word Hunt's answer set and is excluded entirely).
 *
 * Source bank: ${bankPath}
 * Generated: ${generatedAt}
 * Prompts: ${prompts.length} | Categories: ${categories.join(", ")}
${provisionalNote} */`;

const body = `export interface SearchPrompt {
  id: string;
  text: string;
  category: string;
}

export const SEARCH_INDEX_META = {
  source: ${JSON.stringify(bankPath)},
  generatedAt: ${JSON.stringify(generatedAt)},
  promptCount: ${prompts.length},
  provisional: ${provisional},
} as const;

export const SEARCH_PROMPTS: SearchPrompt[] = [
${prompts.map((p) => `  ${JSON.stringify(p)},`).join("\n")}
];
`;

writeFileSync(OUT, `${header}\n\n${body}`);
console.log(`Wrote ${OUT}`);
console.log(`  source: ${bankPath}`);
console.log(`  prompts: ${prompts.length} (skipped ${skipped} invalid, ${duplicates} duplicate ids)`);
console.log(`  categories: ${categories.join(", ")}`);
if (provisional) {
  console.log("  PROVISIONAL — regenerate from src/data/prompts-bank.json after the bank swap.");
}
