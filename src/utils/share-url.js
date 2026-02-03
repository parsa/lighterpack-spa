import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';

// Keep these fields minimal for URL payloads.
const LIST_FIELDS = new Set(['id', 'name', 'categoryIds', 'description']);
const CATEGORY_FIELDS = new Set(['id', 'name', 'categoryItems', 'color']);
const ITEM_FIELDS = new Set(['id', 'name', 'description', 'weight', 'authorUnit', 'price', 'image', 'imageUrl', 'url']);

const UNIT_TO_CODE = {
  oz: 0,
  lb: 1,
  g: 2,
  kg: 3,
};
const CODE_TO_UNIT = ['oz', 'lb', 'g', 'kg'];

// images, price, worn, consumable, listDescription
const DEFAULT_OPTIONAL_FIELDS_MASK = 0b01100;

function pick(obj, allowed) {
  const out = {};
  for (const key of allowed) {
    if (typeof obj[key] !== 'undefined') out[key] = obj[key];
  }
  return out;
}

function maxIdInLibraryData(libraryData) {
  let max = 0;
  for (const list of libraryData.lists || []) max = Math.max(max, Number(list.id) || 0);
  for (const cat of libraryData.categories || []) max = Math.max(max, Number(cat.id) || 0);
  for (const item of libraryData.items || []) max = Math.max(max, Number(item.id) || 0);
  return max;
}

function unitToCode(unit) {
  return typeof UNIT_TO_CODE[unit] === 'number' ? UNIT_TO_CODE[unit] : 0;
}

function codeToUnit(code) {
  return CODE_TO_UNIT[code] || 'oz';
}

function optionalFieldsToMask(optionalFields) {
  let mask = 0;
  if (optionalFields?.images) mask |= 1 << 0;
  if (optionalFields?.price) mask |= 1 << 1;
  if (optionalFields?.worn) mask |= 1 << 2;
  if (optionalFields?.consumable) mask |= 1 << 3;
  if (optionalFields?.listDescription) mask |= 1 << 4;
  return mask;
}

function maskToOptionalFields(mask) {
  return {
    images: !!(mask & (1 << 0)),
    price: !!(mask & (1 << 1)),
    worn: !!(mask & (1 << 2)),
    consumable: !!(mask & (1 << 3)),
    listDescription: !!(mask & (1 << 4)),
  };
}

function trimTuple(tuple) {
  while (tuple.length) {
    const last = tuple[tuple.length - 1];
    if (last === '' || last === 0 || last === null) {
      tuple.pop();
    } else {
      break;
    }
  }
  return tuple;
}

function colorToCompact(color) {
  if (!color) return null;
  if (Array.isArray(color) && color.length === 3) return color;
  if (typeof color === 'object' && typeof color.r === 'number' && typeof color.g === 'number' && typeof color.b === 'number') {
    return [color.r, color.g, color.b];
  }
  return null;
}

function colorFromCompact(color) {
  if (!color) return undefined;
  if (Array.isArray(color) && color.length === 3) {
    return { r: color[0], g: color[1], b: color[2] };
  }
  return undefined;
}

function toCompactPayload(libraryData) {
  const payload = {
    v: 1,
    d: libraryData.defaultListId,
    l: [],
    g: [],
    i: [],
  };

  const tu = unitToCode(libraryData.totalUnit);
  if (tu !== 0) payload.tu = tu;

  const iu = unitToCode(libraryData.itemUnit);
  if (iu !== 0) payload.iu = iu;

  const optionalMask = optionalFieldsToMask(libraryData.optionalFields);
  if (optionalMask !== DEFAULT_OPTIONAL_FIELDS_MASK) payload.o = optionalMask;

  if (libraryData.currencySymbol && libraryData.currencySymbol !== '$') payload.c = libraryData.currencySymbol;

  payload.l = (libraryData.lists || []).map((list) => {
    const tuple = [
      list.id,
      list.categoryIds || [],
      list.name || '',
      list.description || '',
    ];
    return trimTuple(tuple);
  });

  payload.g = (libraryData.categories || []).map((category) => {
    const categoryItems = (category.categoryItems || []).map((ci) => {
      const tuple = [
        ci.itemId,
        typeof ci.qty === 'number' ? ci.qty : 1,
        ci.worn ? 1 : 0,
        ci.consumable ? 1 : 0,
        ci.star || 0,
      ];
      return trimTuple(tuple);
    });

    const tuple = [
      category.id,
      categoryItems,
      category.name || '',
      colorToCompact(category.color),
    ];
    return trimTuple(tuple);
  });

  payload.i = (libraryData.items || []).map((item) => {
    const tuple = [
      item.id,
      typeof item.weight === 'number' ? item.weight : 0,
      unitToCode(item.authorUnit || libraryData.itemUnit),
      item.name || '',
      item.description || '',
      typeof item.price === 'number' ? item.price : 0,
      item.image || '',
      item.imageUrl || '',
      item.url || '',
    ];
    return trimTuple(tuple);
  });

  return payload;
}

function fromCompactPayload(payload) {
  if (!payload || payload.v !== 1) {
    throw new Error('Unsupported share payload version.');
  }

  const totalUnit = codeToUnit(payload.tu || 0);
  const itemUnit = codeToUnit(payload.iu || 0);
  const optionalFields = maskToOptionalFields(typeof payload.o === 'number' ? payload.o : DEFAULT_OPTIONAL_FIELDS_MASK);
  const currencySymbol = payload.c || '$';

  const lists = (payload.l || []).map((t) => ({
    id: t[0],
    categoryIds: t[1] || [],
    name: t[2] || '',
    description: t[3] || '',
  }));

  const categories = (payload.g || []).map((t) => ({
    id: t[0],
    categoryItems: (t[1] || []).map((ci) => ({
      itemId: ci[0],
      qty: typeof ci[1] === 'number' ? ci[1] : 1,
      worn: ci[2] ? 1 : 0,
      consumable: !!ci[3],
      star: ci[4] || 0,
    })),
    name: t[2] || '',
    color: colorFromCompact(t[3]),
  }));

  const items = (payload.i || []).map((t) => ({
    id: t[0],
    weight: typeof t[1] === 'number' ? t[1] : 0,
    authorUnit: codeToUnit(t[2] || 0),
    name: t[3] || '',
    description: t[4] || '',
    price: typeof t[5] === 'number' ? t[5] : 0,
    image: t[6] || '',
    imageUrl: t[7] || '',
    url: t[8] || '',
  }));

  const defaultListId = payload.d || (lists[0] ? lists[0].id : 1);

  const libraryData = {
    version: '0.3',
    totalUnit,
    itemUnit,
    defaultListId,
    sequence: 0,
    optionalFields,
    currencySymbol,
    showSidebar: true,
    lists,
    categories,
    items,
  };
  libraryData.sequence = maxIdInLibraryData(libraryData);
  return libraryData;
}

export function buildShareLibraryData(library, { onlyCurrentList = false } = {}) {
  const full = library.save();

  const base = {
    version: full.version,
    totalUnit: full.totalUnit,
    itemUnit: full.itemUnit,
    defaultListId: full.defaultListId,
    sequence: full.sequence,
    optionalFields: full.optionalFields,
    currencySymbol: full.currencySymbol,
  };

  if (!onlyCurrentList) {
    const items = (full.items || []).map((i) => pick(i, ITEM_FIELDS));
    const categories = (full.categories || []).map((c) => pick(c, CATEGORY_FIELDS));
    const lists = (full.lists || []).map((l) => pick(l, LIST_FIELDS));
    return {
      ...base,
      items,
      categories,
      lists,
    };
  }

  const activeList = full.lists.find((l) => l.id === full.defaultListId) || full.lists[0];
  if (!activeList) {
    return {
      ...base,
      items: [],
      categories: [],
      lists: [],
    };
  }

  const list = pick(activeList, LIST_FIELDS);

  const categoryIdSet = new Set(list.categoryIds || []);
  const categories = (full.categories || [])
    .filter((c) => categoryIdSet.has(c.id))
    .map((c) => pick(c, CATEGORY_FIELDS));

  const itemIdSet = new Set();
  for (const c of categories) {
    for (const ci of c.categoryItems || []) {
      if (typeof ci?.itemId !== 'undefined') itemIdSet.add(ci.itemId);
    }
  }
  const items = (full.items || []).filter((i) => itemIdSet.has(i.id)).map((i) => pick(i, ITEM_FIELDS));

  const minimal = {
    ...base,
    items,
    categories,
    lists: [list],
    defaultListId: list.id,
  };
  minimal.sequence = maxIdInLibraryData(minimal);
  return minimal;
}

export function encodeShareData(data) {
  const compact = toCompactPayload(data);
  const json = JSON.stringify(compact);
  const encoded = compressToEncodedURIComponent(json);
  if (!encoded) {
    throw new Error('Unable to encode share payload.');
  }
  return encoded;
}

export function decodeShareData(encoded) {
  const json = decompressFromEncodedURIComponent(encoded);
  if (!json) {
    throw new Error('Unable to decode share payload.');
  }
  const parsed = JSON.parse(json);

  // Back-compat: older links contained full Library.save() JSON.
  if (parsed && typeof parsed === 'object' && Array.isArray(parsed.items) && Array.isArray(parsed.categories) && Array.isArray(parsed.lists)) {
    return parsed;
  }

  return fromCompactPayload(parsed);
}

export function buildShareUrl(encodedPayload) {
  const base = window.location.origin + window.location.pathname;
  return `${base}#/s/${encodedPayload}`;
}

