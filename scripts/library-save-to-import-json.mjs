#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

function usage() {
  // eslint-disable-next-line no-console
  console.log(`
Normalize/validate a LighterPack library.save() JSON for SPA import.

This is useful if you:
- copied JSON that was double-stringified (a JSON string containing JSON), or
- want to ensure required fields/defaults exist.

Usage:
  node scripts/library-save-to-import-json.mjs <input.json> [--out <output.json>]

Examples:
  node scripts/library-save-to-import-json.mjs ../dump.json
  node scripts/library-save-to-import-json.mjs ../dump.json --out ../library-import.json
`.trim());
}

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function computeMaxId(libraryData) {
  let max = 0;
  for (const list of libraryData.lists || []) max = Math.max(max, Number(list?.id) || 0);
  for (const cat of libraryData.categories || []) max = Math.max(max, Number(cat?.id) || 0);
  for (const item of libraryData.items || []) max = Math.max(max, Number(item?.id) || 0);
  return max;
}

async function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv.includes('-h') || argv.includes('--help')) {
    usage();
    process.exit(argv.length ? 0 : 1);
  }

  const inputPath = argv.find((a) => !a.startsWith('-'));
  const outFlagIndex = argv.indexOf('--out');
  const outPath = outFlagIndex > -1 ? argv[outFlagIndex + 1] : null;

  if (!inputPath) {
    usage();
    process.exit(1);
  }

  const raw = await fs.readFile(inputPath, 'utf8');

  let parsed = JSON.parse(raw);
  // Some people copy JSON.stringify(library.save()) (a JSON string) to a file.
  if (typeof parsed === 'string') {
    parsed = JSON.parse(parsed);
  }

  if (!isPlainObject(parsed)) {
    // eslint-disable-next-line no-console
    console.error('Input JSON must be an object.');
    process.exit(2);
  }

  if (!Array.isArray(parsed.items) || !Array.isArray(parsed.categories) || !Array.isArray(parsed.lists)) {
    // eslint-disable-next-line no-console
    console.error('Invalid library file: expected top-level arrays: items, categories, lists.');
    process.exit(2);
  }

  // Defaults aligned with `src/dataTypes.js`.
  parsed.version = parsed.version || '0.3';
  parsed.totalUnit = parsed.totalUnit || 'oz';
  parsed.itemUnit = parsed.itemUnit || 'oz';
  parsed.showSidebar = typeof parsed.showSidebar === 'boolean' ? parsed.showSidebar : true;
  parsed.currencySymbol = parsed.currencySymbol || '$';

  const defaultOptionalFields = {
    images: false,
    price: false,
    worn: true,
    consumable: true,
    listDescription: false,
  };
  parsed.optionalFields = { ...defaultOptionalFields, ...(parsed.optionalFields || {}) };

  if (!parsed.defaultListId) {
    parsed.defaultListId = parsed.lists[0]?.id || 1;
  }

  const maxId = computeMaxId(parsed);
  if (!parsed.sequence || Number(parsed.sequence) < maxId) {
    parsed.sequence = maxId;
  }

  const output =
    outPath ||
    path.resolve(
      process.cwd(),
      `library-import-${path.basename(inputPath, path.extname(inputPath))}.json`,
    );

  await fs.writeFile(output, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8');

  // eslint-disable-next-line no-console
  console.log(`Wrote ${output}`);
  // eslint-disable-next-line no-console
  console.log(`- lists: ${parsed.lists.length}, categories: ${parsed.categories.length}, items: ${parsed.items.length}`);
}

await main();

