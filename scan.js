// Factory loads for box scan. Every muzzle velocity and ballistic coefficient
// is copied from that row's source page. Nothing here is estimated.
// A single published "Ballistic Coefficient" is stored as G1, which is how
// these hunting tables are printed and how the four built-in presets already
// treat the same Winchester and Hornady numbers.

const BRAND = { winchester: 'Winchester', federal: 'Federal', hornady: 'Hornady', remington: 'Remington' };
const CALIBER = {
  '308': '.308 Win',
  '3006': '.30-06',
  '65cm': '6.5 Creedmoor',
  '270': '.270 Win',
  '300wm': '.300 Win Mag',
  '223': '.223 Rem',
  '556': '5.56mm',
  '243': '.243 Win',
  '7mm08': '7mm-08',
  '12ga': '12 ga',
  '20ga': '20 ga',
};

function row(name, brand, caliber, grains, lines, mv, bc, zero, source, extra) {
  return { name, brand, caliber, grains, lines, mv, bc, model: 'G1', zero, source, ...(extra ? { sourceUrl: source, ...extra } : {}) };
}

const W = 'https://winchester.com/Products/Ammunition/Rifle';
const COPPER = `${W}/Copper-Impact`;
const DEER = `${W}/Deer-Season-XP`;
const USA = `${W}/USA`;
const SUPER = `${W}/Super-X`;
const PSHOK = 'https://www.federalpremium.com/rifle/power-shok/';
const FUSION = 'https://www.federalpremium.com/rifle/fusion/';
const CREED = 'https://www.federalpremium.com/rifle/shop-by-caliber/6.5-creedmoor/';
const EAGLE = 'https://www.federalpremium.com/rifle/american-eagle/';
const LOKT = 'https://www.remington.com/rifle/core-lokt-rifle/';
const LOKT65 = 'https://www.remington.com/rifle/shop-by-caliber/shop-all-calibers/29-27657.html';

export const LOADS = [
  row('20 GA 250 gr Hornady SST', 'hornady', '20ga', 250, ['sst'], 1800, 0.2, 150, 'https://www.hornady.com/ammunition/shotgun/20-ga-sst-slug-250-gr-sst'),
  row('12 GA 300 gr Hornady SST', 'hornady', '12ga', 300, ['sst'], 2000, 0.2, 100, 'https://www.hornady.com/ammunition/shotgun/12-ga-sst-300-gr-ftx-slug'),
  row('6.5 Creedmoor 129 gr Hornady SST Superformance', 'hornady', '65cm', 129, ['sst', 'superformance'], 2950, 0.485, 200, 'https://www.hornady.com/ammunition/rifle/6-5-creedmoor-129-gr-sst-superformance'),

  row('.308 Win 150 gr Winchester Copper Impact', 'winchester', '308', 150, ['copper impact', 'copper extreme'], 2810, 0.387, 200, COPPER),
  row('.243 Win 85 gr Winchester Copper Impact', 'winchester', '243', 85, ['copper impact', 'copper extreme'], 3260, 0.344, 200, COPPER),
  row('.270 Win 130 gr Winchester Copper Impact', 'winchester', '270', 130, ['copper impact', 'copper extreme'], 3000, 0.418, 200, COPPER),
  row('6.5 Creedmoor 125 gr Winchester Copper Impact', 'winchester', '65cm', 125, ['copper impact', 'copper extreme'], 2850, 0.428, 200, COPPER),
  row('.300 Win Mag 180 gr Winchester Copper Impact', 'winchester', '300wm', 180, ['copper impact', 'copper extreme'], 2950, 0.47, 200, W),

  row('.308 Win 150 gr Winchester Deer Season XP', 'winchester', '308', 150, ['deer season'], 2820, 0.392, 200, DEER),
  row('.308 Win 168 gr Winchester Deer Season XP', 'winchester', '308', 168, ['deer season'], 2670, 0.396, 200, DEER),
  row('.30-06 150 gr Winchester Deer Season XP', 'winchester', '3006', 150, ['deer season'], 2920, 0.392, 200, DEER),
  row('.30-06 180 gr Winchester Deer Season XP', 'winchester', '3006', 180, ['deer season'], 2750, 0.422, 200, DEER),
  row('.243 Win 95 gr Winchester Deer Season XP', 'winchester', '243', 95, ['deer season'], 3100, 0.363, 200, DEER),
  row('.223 Rem 64 gr Winchester Deer Season XP', 'winchester', '223', 64, ['deer season'], 3020, 0.282, 200, DEER),
  row('6.5 Creedmoor 125 gr Winchester Deer Season XP', 'winchester', '65cm', 125, ['deer season'], 2850, 0.54, 200, DEER),
  row('6.5 Creedmoor 140 gr Winchester Deer Season XP', 'winchester', '65cm', 140, ['deer season'], 2650, 0.478, 200, DEER),
  row('7mm-08 140 gr Winchester Deer Season XP', 'winchester', '7mm08', 140, ['deer season'], 2800, 0.484, 200, DEER),
  row('.300 Win Mag 150 gr Winchester Deer Season XP', 'winchester', '300wm', 150, ['deer season'], 3260, 0.392, 200, W),

  row('5.56mm M193 55 gr Winchester', 'winchester', '556', 55, ['m193'], 3180, 0.246, 200, USA),
  row('.223 Rem 55 gr Winchester USA', 'winchester', '223', 55, ['usa'], 3240, 0.255, 200, USA),
  row('.223 Rem 62 gr Winchester USA', 'winchester', '223', 62, ['usa'], 3100, 0.283, 200, USA),
  row('6.5 Creedmoor 125 gr Winchester USA', 'winchester', '65cm', 125, ['usa'], 2850, 0.365, 200, USA),

  row('.223 Rem 55 gr Winchester Super-X', 'winchester', '223', 55, ['super x', 'superx'], 3240, 0.197, 200, SUPER),
  row('.243 Win 80 gr Winchester Super-X', 'winchester', '243', 80, ['super x', 'superx'], 3350, 0.255, 200, SUPER),
  row('.30-06 125 gr Winchester Super-X', 'winchester', '3006', 125, ['super x', 'superx'], 3140, 0.268, 200, SUPER),

  row('.223 Rem 55 gr Federal Power-Shok', 'federal', '223', 55, ['power shok', 'powershok'], 3240, 0.222, 200, PSHOK),
  row('.308 Win 180 gr Federal Power-Shok', 'federal', '308', 180, ['power shok', 'powershok'], 2570, 0.382, 200, PSHOK),
  row('.30-06 180 gr Federal Power-Shok', 'federal', '3006', 180, ['power shok', 'powershok'], 2700, 0.385, 200, PSHOK),
  row('.243 Win 100 gr Federal Power-Shok', 'federal', '243', 100, ['power shok', 'powershok'], 2960, 0.355, 200, PSHOK),
  row('.270 Win 130 gr Federal Power-Shok', 'federal', '270', 130, ['power shok', 'powershok'], 3060, 0.372, 200, PSHOK),
  row('.270 Win 150 gr Federal Power-Shok', 'federal', '270', 150, ['power shok', 'powershok'], 2830, 0.261, 200, PSHOK),
  row('6.5 Creedmoor 140 gr Federal Power-Shok', 'federal', '65cm', 140, ['power shok', 'powershok'], 2725, 0.405, 200, CREED),

  row('.308 Win 150 gr Federal Fusion', 'federal', '308', 150, ['fusion'], 2820, 0.414, 200, FUSION),
  row('.308 Win 165 gr Federal Fusion', 'federal', '308', 165, ['fusion'], 2700, 0.446, 200, FUSION),
  row('.308 Win 180 gr Federal Fusion', 'federal', '308', 180, ['fusion'], 2600, 0.485, 200, FUSION),
  row('.30-06 150 gr Federal Fusion', 'federal', '3006', 150, ['fusion'], 2900, 0.41, 200, FUSION),
  row('.30-06 165 gr Federal Fusion', 'federal', '3006', 165, ['fusion'], 2790, 0.454, 200, FUSION),
  row('.30-06 180 gr Federal Fusion', 'federal', '3006', 180, ['fusion'], 2700, 0.498, 200, FUSION),
  row('.243 Win 95 gr Federal Fusion', 'federal', '243', 95, ['fusion'], 2980, 0.376, 200, FUSION),
  row('.270 Win 150 gr Federal Fusion', 'federal', '270', 150, ['fusion'], 2850, 0.471, 200, FUSION),
  row('7mm-08 120 gr Federal Fusion', 'federal', '7mm08', 120, ['fusion'], 3000, 0.335, 200, FUSION),
  row('7mm-08 140 gr Federal Fusion', 'federal', '7mm08', 140, ['fusion'], 2850, 0.39, 200, FUSION),
  row('.300 Win Mag 165 gr Federal Fusion', 'federal', '300wm', 165, ['fusion'], 3080, 0.449, 200, FUSION),
  row('6.5 Creedmoor 140 gr Federal Fusion', 'federal', '65cm', 140, ['fusion'], 2725, 0.439, 200, CREED),

  row('.223 Rem 55 gr Federal American Eagle', 'federal', '223', 55, ['american eagle'], 3240, 0.269, 200, EAGLE),
  row('.308 Win 150 gr Federal American Eagle', 'federal', '308', 150, ['american eagle'], 2820, 0.408, 200, EAGLE),

  row('.243 Win 100 gr Remington Core-Lokt', 'remington', '243', 100, ['core lokt'], 2960, 0.356, 200, LOKT),
  row('.308 Win 180 gr Remington Core-Lokt', 'remington', '308', 180, ['core lokt'], 2620, 0.383, 200, LOKT),
  row('.308 Win 150 gr Remington Core-Lokt Tipped', 'remington', '308', 150, ['core lokt tipped'], 2840, 0.415, 200, LOKT),
  row('.308 Win 165 gr Remington Core-Lokt Tipped', 'remington', '308', 165, ['core lokt tipped'], 2700, 0.447, 200, LOKT),
  row('.30-06 150 gr Remington Core-Lokt', 'remington', '3006', 150, ['core lokt'], 2910, 0.314, 200, LOKT),
  row('.30-06 165 gr Remington Core-Lokt', 'remington', '3006', 165, ['core lokt'], 2800, 0.339, 200, LOKT),
  row('.30-06 180 gr Remington Core-Lokt', 'remington', '3006', 180, ['core lokt'], 2700, 0.383, 200, LOKT),
  row('.270 Win 130 gr Remington Core-Lokt', 'remington', '270', 130, ['core lokt'], 3060, 0.336, 200, LOKT),
  row('6.5 Creedmoor 140 gr Remington Core-Lokt', 'remington', '65cm', 140, ['core lokt'], 2700, 0.41, 200, LOKT65),

  row('7.62x39 123 gr Federal Power-Shok', 'federal', '762x39', 123, ['power shok', 'powershok', '7.62x39', '762'], 2350, 0.274, 200, 'https://www.federalpremium.com/rifle/power-shok/11-76239B.html', {
    sourceNote: 'Federal 76239B. Product table: 123 gr Jacketed Soft Point, ballistic coefficient .274, muzzle velocity 2350 fps.',
  }),
  row('300 Blackout 200 gr Winchester Power-Point Subsonic', 'winchester', '300blk', 200, ['power point', 'powerpoint', 'subsonic', '300 blk', 'blackout'], 1060, 0.306, 100, 'https://winchester.com/Products/Ammunition/Rifle/Power-Point', {
    max: 200,
    sourceNote: 'Winchester X300BLKX. Power-Point table: 200 gr Power-Point Subsonic, ballistic coefficient 0.306, muzzle velocity 1060 fps, muzzle energy 499 ft-lb.',
  }),
  row('300 Blackout 220 gr Federal American Eagle Subsonic', 'federal', '300blk', 220, ['american eagle', 'subsonic', '300 blk', 'blackout'], 1000, 0.65, 100, 'https://www.federalpremium.com/rifle/american-eagle/american-eagle-rifle-suppressor/11-AE300BLKSUP2.html', {
    max: 200,
    sourceNote: 'Federal AE300BLKSUP2. Product table: 220 gr Open Tip Match, ballistic coefficient .650, muzzle velocity 1000 fps.',
  }),
];

// Shown first in the ammunition dropdown. Names are the labels the picker displays.
export const POPULAR = [
  '.308 Win 150 gr Winchester Copper Impact',
  '.308 Win 150 gr Winchester Deer Season XP',
  '.308 Win 150 gr Federal Fusion',
  '.308 Win 150 gr Federal American Eagle',
  '.30-06 150 gr Federal Fusion',
  '.30-06 180 gr Remington Core-Lokt',
  '.270 Win 130 gr Federal Power-Shok',
  '.243 Win 100 gr Remington Core-Lokt',
  '6.5 Creedmoor 129 gr Hornady SST Superformance',
  '6.5 Creedmoor 140 gr Federal Fusion',
  '7mm-08 140 gr Federal Fusion',
  '.300 Win Mag 180 gr Winchester Copper Impact',
  '7.62x39 123 gr Federal Power-Shok',
  '20 GA 250 gr Hornady SST (Shotgun)',
  '12 GA 300 gr Hornady SST',
  '5.56mm M193 55 gr Winchester Target & Practice',
  '.223 Rem 55 gr Federal American Eagle',
  '.223 Rem 62 gr Winchester USA',
  '300 Blackout 200 gr Winchester Power-Point Subsonic',
  '300 Blackout 220 gr Federal American Eagle Subsonic',
];

export function normalizeBoxText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\.0+8\b/g, ' 308')
    .replace(/\b008\b/g, '308')
    .replace(/\b3o8\b/g, '308')
    .replace(/\s+/g, ' ')
    .trim();
}

function caliberOf(text) {
  if (/300 win(?:chester)? mag|\.300 win mag|\b300 wm\b/.test(text)) return '300wm';
  if (/\b30 06\b|\b3006\b/.test(text)) return '3006';
  if (/7 ?mm ?0?8\b|7mm08/.test(text)) return '7mm08';
  if (/6\.5 (?:creedmoor|cm|crd)\b/.test(text)) return '65cm';
  if (/5\.56|\b556\b/.test(text)) return '556';
  if (/\b223\b/.test(text) && !/223 wss/.test(text)) return '223';
  if (/\b308\b/.test(text)) return '308';
  if (/\b270\b/.test(text) && !/270 wsm/.test(text)) return '270';
  if (/\b243\b/.test(text)) return '243';
  if (/\b12 ga(?:uge)?\b/.test(text)) return '12ga';
  if (/\b20 ga(?:uge)?\b/.test(text)) return '20ga';
  return '';
}

function brandOf(text) {
  if (/\bhornady\b/.test(text)) return 'hornady';
  if (/\bremington\b/.test(text)) return 'remington';
  if (/\bfederal\b/.test(text)) return 'federal';
  if (/\bwinchester\b/.test(text)) return 'winchester';
  return '';
}

function grainsOf(text) {
  const found = text.match(/\b(\d{2,3}) ?(?:gr|grain|grains)\b/);
  return found ? Number(found[1]) : null;
}

export function parseBoxText(raw) {
  const text = normalizeBoxText(raw);
  const brand = brandOf(text);
  const caliber = caliberOf(text);
  const grains = grainsOf(text);
  const parts = [];
  if (brand) parts.push(BRAND[brand]);
  if (caliber) parts.push(CALIBER[caliber]);
  if (grains) parts.push(`${grains} gr`);
  return {
    text,
    brand,
    caliber,
    grains,
    gauge: caliber === '12ga' || caliber === '20ga',
    label: parts.join(' '),
  };
}

function longestLine(load, text) {
  let best = '';
  for (const phrase of load.lines) {
    if (text.includes(phrase) && phrase.length > best.length) best = phrase;
  }
  return best;
}

export function matchLoad(raw, loads = LOADS) {
  const parsed = typeof raw === 'string' ? parseBoxText(raw) : raw;
  const text = parsed.text || '';
  if (!parsed.brand || !parsed.caliber || !parsed.grains) return { parsed, load: null };
  const candidates = loads.filter((load) =>
    load.brand === parsed.brand && load.caliber === parsed.caliber && load.grains === parsed.grains);
  const hits = candidates
    .map((load) => ({ load, phrase: longestLine(load, text) }))
    .filter((hit) => hit.phrase)
    .sort((a, b) => b.phrase.length - a.phrase.length);
  if (hits.length === 1 || (hits.length > 1 && hits[0].phrase.length > hits[1].phrase.length)) {
    return { parsed, load: hits[0].load };
  }
  if (!hits.length && candidates.length === 1) return { parsed, load: candidates[0] };
  return { parsed, load: null };
}

let workerPromise = null;

async function imageOf(source) {
  if (typeof HTMLCanvasElement !== 'undefined' && source instanceof HTMLCanvasElement) return source;
  const url = URL.createObjectURL(source);
  try {
    const img = new Image();
    img.decoding = 'async';
    const ready = new Promise((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('unreadable image'));
    });
    img.src = url;
    await ready;
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function preprocess(img) {
  const sw = img.naturalWidth || img.width;
  const sh = img.naturalHeight || img.height;
  const long = Math.max(sw, sh) || 1;
  const scale = Math.min(1600 / long, Math.max(1, 1100 / long));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = frame.data;
  for (let i = 0; i < px.length; i += 4) {
    let g = px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
    g = Math.min(255, Math.max(0, (g - 128) * 1.45 + 128));
    px[i] = px[i + 1] = px[i + 2] = g;
  }
  ctx.putImageData(frame, 0, 0);
  return canvas;
}

async function reader() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const api = await import('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js');
      const createWorker = api.createWorker || api.default.createWorker;
      const worker = await createWorker('eng', 1, {
        workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',
        corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js',
        langPath: 'https://tessdata.projectnaptha.com/4.0.0_fast',
        workerBlobURL: true,
        logger() {},
      });
      await worker.setParameters({ tessedit_pageseg_mode: '6' });
      return worker;
    })().catch((error) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

export async function readBox(source) {
  const started = performance.now();
  const img = await imageOf(source);
  const canvas = preprocess(img);
  const worker = await reader();
  const result = await worker.recognize(canvas);
  const raw = result?.data?.text || '';
  const text = /[a-z]/i.test(raw) ? raw : '';
  const matched = matchLoad(text);
  return { ...matched, text, ms: Math.round(performance.now() - started) };
}
