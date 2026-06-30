// db.js — lightweight JSON-file datastore (no native bindings needed).
// Swap this module out for Postgres/Mongo/etc later without touching routes,
// as long as the same async method shape is preserved.

const fs = require('fs');
const path = require('path');

const DB_DIR = path.join(__dirname, 'db');
const DB_FILE = path.join(DB_DIR, 'store.json');

if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

function defaultData() {
  return {
    products: [],
    discounts: [],
    orders: [],
    counters: { product: 0, discount: 0, order: 0 }
  };
}

function load() {
  if (!fs.existsSync(DB_FILE)) {
    save(defaultData());
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.error('Corrupt DB file, reinitializing:', e.message);
    const fresh = defaultData();
    save(fresh);
    return fresh;
  }
}

function save(data) {
  // atomic-ish write: write to temp then rename
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, DB_FILE);
}

let data = load();

function nextId(kind) {
  data.counters[kind] = (data.counters[kind] || 0) + 1;
  return data.counters[kind];
}

function persist() {
  save(data);
}

module.exports = {
  get raw() { return data; },
  nextId,
  persist,
  reload() { data = load(); return data; }
};
