#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

import { load } from 'cheerio';

function usage() {
  // eslint-disable-next-line no-console
  console.log(`
Convert a LighterPack DOM dump HTML file into an importable library JSON.

Usage:
  node scripts/domdump-to-library-json.mjs <dump.html> [--out <output.json>]

Examples:
  node scripts/domdump-to-library-json.mjs ../dump.html
  node scripts/domdump-to-library-json.mjs ../dump.html --out emigrant.json
`.trim());
}

function normalizeText(str) {
  return String(str || '').replace(/\s+/g, ' ').trim();
}

function parseRgb(styleValue) {
  const m = /rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i.exec(styleValue || '');
  if (!m) return undefined;
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
}

function weightToMg(value, unit) {
  if (unit === 'g') return value * 1000;
  if (unit === 'kg') return value * 1000000;
  if (unit === 'oz') return value * 28349.5;
  if (unit === 'lb') return value * 453592;
  return 0;
}

function parseWeightAndUnit(text) {
  const normalized = normalizeText(text);
  // Expect e.g. "12.3 oz" or "256 g"
  const parts = normalized.split(' ').filter(Boolean);
  if (parts.length < 2) return { value: 0, unit: 'oz' };
  const unit = parts[parts.length - 1];
  const value = parseFloat(parts[parts.length - 2]);
  if (Number.isNaN(value)) return { value: 0, unit };
  return { value, unit };
}

function parseOptionalFields($) {
  // The DOM dump often doesn't include live checkbox state, so we default to app defaults.
  const defaults = {
    images: false,
    price: false,
    worn: true,
    consumable: true,
    listDescription: false,
  };

  const labels = $('#lpOptionalFields .lpOptionalField');
  if (!labels || labels.length < 5) {
    return defaults;
  }

  // If the dump does include checked attributes, apply them in the expected order.
  const keys = ['images', 'price', 'worn', 'consumable', 'listDescription'];
  labels.each((idx, el) => {
    const input = $(el).find('input[type="checkbox"]').first();
    const checkedAttr = input.attr('checked');
    if (typeof checkedAttr !== 'undefined') {
      defaults[keys[idx]] = true;
    }
  });

  return defaults;
}

function parseExternalId($) {
  const csvHref = $('#csvUrl').attr('href');
  const m1 = /\/csv\/([a-z0-9]+)\b/i.exec(csvHref || '');
  if (m1) return m1[1];

  const embedText = $('#embedUrl').text();
  const m2 = /\/e\/([a-z0-9]+)\b/i.exec(embedText || '');
  if (m2) return m2[1];

  return '';
}

function parseActiveListName($) {
  // Sidebar reflects list name as text node, unlike the header input which often stays "New List" in outerHTML dumps.
  const name = $('#lists .lpLibraryList.lpActive .lpListName').first().text();
  return normalizeText(name);
}

function parseTotalUnit($) {
  const unit = $('.lpListSummary .lpTotalsContainer .lpFooter.lpTotal .lpTotalUnit .lpDisplay').first().text();
  return normalizeText(unit) || 'oz';
}

function parseCategorySummaries($) {
  const rows = $('.lpListSummary .lpTotalsContainer .lpTotalCategory.lpRow');
  const out = [];

  rows.each((_idx, el) => {
    const $el = $(el);
    const cells = $el.find('.lpCell');
    const name = normalizeText(cells.eq(1).text());
    const style = $el.find('.lpLegend').attr('style');
    const color = parseRgb(style);
    out.push({ name, color });
  });
  return out;
}

function parseGearLibraryItems($) {
  const items = [];
  const byId = new Map();

  $('#library li.lpLibraryItem[data-item-id]').each((_idx, el) => {
    const $el = $(el);
    const id = parseInt($el.attr('data-item-id'), 10);
    if (!Number.isFinite(id)) return;

    const name = normalizeText($el.find('.lpName').first().text());
    const description = normalizeText($el.find('.lpDescription').first().text());

    const { value, unit } = parseWeightAndUnit($el.find('.lpWeight').first().text());
    const weight = weightToMg(value, unit);

    const url = $el.find('a.lpName').attr('href') || '';

    const item = {
      id,
      name,
      description,
      weight,
      authorUnit: unit || 'oz',
      price: 0,
      image: '',
      imageUrl: '',
      url,
    };

    items.push(item);
    byId.set(id, item);
  });

  items.sort((a, b) => a.id - b.id);
  return { items, byId };
}

function parseListCategories($, categorySummaries, itemById) {
  const categories = [];
  const categoryIds = [];

  const categoryEls = $('.lpCategories > li.lpCategory');
  categoryEls.each((idx, el) => {
    const $cat = $(el);
    const id = parseInt($cat.attr('id'), 10);
    if (!Number.isFinite(id)) return;

    const summary = categorySummaries[idx] || {};
    const name = summary.name || '';
    const color = summary.color;

    const categoryItems = [];
    $cat.find('li.lpItem[id]').each((_j, itemEl) => {
      const $item = $(itemEl);
      const itemId = parseInt($item.attr('id'), 10);
      if (!Number.isFinite(itemId)) return;

      // Try to read unit from the list row, fall back to gear library.
      const unit = normalizeText($item.find('.lpWeightCell .lpUnitSelect .lpDisplay').first().text()) || itemById.get(itemId)?.authorUnit || 'oz';
      const existing = itemById.get(itemId);
      if (existing) {
        existing.authorUnit = unit;
      }

      const qtyAttr = $item.find('.lpQtyCell input.lpQty').attr('value');
      const qty = qtyAttr ? parseFloat(qtyAttr) : 1;

      const worn = $item.find('.lpWorn.lpActive').length ? 1 : 0;
      const consumable = $item.find('.lpConsumable.lpActive').length ? true : false;

      let star = 0;
      const starClass = $item.find('.lpStar').attr('class') || '';
      const m = /lpStar(\d+)/.exec(starClass);
      if (m) star = parseInt(m[1], 10) || 0;

      categoryItems.push({
        qty: Number.isFinite(qty) ? qty : 1,
        worn,
        consumable,
        star,
        itemId,
      });

      if (!itemById.has(itemId)) {
        // Create a placeholder item so Library.load doesn't drop the categoryItem.
        itemById.set(itemId, {
          id: itemId,
          name: '',
          description: '',
          weight: 0,
          authorUnit: unit,
          price: 0,
          image: '',
          imageUrl: '',
          url: '',
        });
      }
    });

    categories.push({
      id,
      name,
      ...(color ? { color } : {}),
      categoryItems,
    });
    categoryIds.push(id);
  });

  categories.sort((a, b) => a.id - b.id);
  return { categories, categoryIds };
}

function computeSequence({ lists, categories, items }) {
  let max = 0;
  for (const l of lists) max = Math.max(max, Number(l.id) || 0);
  for (const c of categories) max = Math.max(max, Number(c.id) || 0);
  for (const i of items) max = Math.max(max, Number(i.id) || 0);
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

  const html = await fs.readFile(inputPath, 'utf8');
  const $ = load(html);

  const listName = parseActiveListName($) || path.basename(inputPath, path.extname(inputPath));
  const externalId = parseExternalId($);
  const totalUnit = parseTotalUnit($);
  const optionalFields = parseOptionalFields($);
  const categorySummaries = parseCategorySummaries($);
  const { items, byId: itemById } = parseGearLibraryItems($);
  const { categories, categoryIds } = parseListCategories($, categorySummaries, itemById);

  // Ensure items list includes placeholders created during category parsing.
  const allItems = Array.from(itemById.values()).sort((a, b) => a.id - b.id);

  const list = {
    id: 1,
    name: listName,
    description: '',
    categoryIds,
    ...(externalId ? { externalId } : {}),
  };

  const libraryData = {
    version: '0.3',
    totalUnit: totalUnit || 'oz',
    itemUnit: 'oz',
    defaultListId: list.id,
    sequence: 0,
    showSidebar: true,
    optionalFields,
    currencySymbol: '$',
    items: allItems,
    categories,
    lists: [list],
  };

  libraryData.sequence = computeSequence(libraryData);

  const json = JSON.stringify(libraryData, null, 2);

  const output = outPath || `library-${(externalId || listName || 'dump').replace(/[^a-z0-9\\-]/gi, '_')}.json`;
  await fs.writeFile(output, json, 'utf8');

  // eslint-disable-next-line no-console
  console.log(`Wrote ${output}`);
  // eslint-disable-next-line no-console
  console.log(`- list: ${listName}${externalId ? ` (externalId: ${externalId})` : ''}`);
  // eslint-disable-next-line no-console
  console.log(`- items: ${allItems.length}, categories: ${categories.length}`);
}

await main();

