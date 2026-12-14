#!/usr/bin/env node
// xianyu-assistant 账本：SQLite 单文件（Node 内置 node:sqlite，零依赖）。
// Node 22 需带 --experimental-sqlite 运行；Node >=23.4 无需标志。
// 用法示例：
//   node store.mjs init --db data/state.sqlite
//   node store.mjs conv-upsert --db data/state.sqlite --buyer "Aria" --last-message "？" --last-time "11-15" --unread 1
//   node store.mjs listing-add --db data/state.sqlite --product opc-ops --title "..." --price-minor 1990 --status submitted --item-url "..."
import { DatabaseSync } from 'node:sqlite';

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out[key] = true;
      else { out[key] = next; i++; }
    } else out._.push(a);
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const cmd = args._[0];
const dbPath = args.db;
if (!cmd || !dbPath) {
  console.error('usage: store.mjs <cmd> --db <path> [flags]');
  process.exit(1);
}
const now = () => new Date().toISOString();

const db = new DatabaseSync(dbPath);
db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS conversations (
  buyer TEXT PRIMARY KEY,
  last_message TEXT, last_time TEXT,
  unread INTEGER DEFAULT 0,
  handled INTEGER DEFAULT 0,
  last_seen_at TEXT
);
CREATE TABLE IF NOT EXISTS patrol_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  started_at TEXT, finished_at TEXT,
  summary TEXT, findings TEXT
);
CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_key TEXT NOT NULL,
  title TEXT, price_minor INTEGER,
  status TEXT NOT NULL DEFAULT 'draft',
  item_id TEXT, item_url TEXT,
  submitted_at TEXT, note TEXT,
  UNIQUE(product_key, submitted_at)
);
CREATE TABLE IF NOT EXISTS orders (
  order_no TEXT PRIMARY KEY,
  source TEXT, status TEXT, paid_at TEXT,
  product_hint TEXT,
  delivery_state TEXT DEFAULT 'pending',
  discovered_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT NOT NULL,
  batch_ref TEXT, content_ref TEXT,
  action TEXT NOT NULL,
  outcome TEXT NOT NULL,
  note TEXT, created_at TEXT,
  UNIQUE(order_no, action, content_ref)
);
`);

function j(v) { return v === undefined ? null : v; }

const commands = {
  init() { console.log(JSON.stringify({ ok: true, db: dbPath })); },
  'run-start'() {
    const info = db.prepare('INSERT INTO patrol_runs (kind, started_at) VALUES (?, ?)').run(j(args.kind), now());
    console.log(JSON.stringify({ ok: true, id: Number(info.lastInsertRowid) }));
  },
  'run-end'() {
    db.prepare('UPDATE patrol_runs SET finished_at=?, summary=?, findings=? WHERE id=?')
      .run(now(), j(args.summary), j(args.findings), Number(args.id));
    console.log(JSON.stringify({ ok: true, id: Number(args.id) }));
  },
  'conv-upsert'() {
    db.prepare(`INSERT INTO conversations (buyer, last_message, last_time, unread, last_seen_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(buyer) DO UPDATE SET last_message=excluded.last_message, last_time=excluded.last_time,
        unread=excluded.unread, last_seen_at=excluded.last_seen_at`)
      .run(j(args.buyer), j(args['last-message']), j(args['last-time']), Number(args.unread || 0), now());
    console.log(JSON.stringify({ ok: true, buyer: args.buyer }));
  },
  'conv-list'() {
    const rows = db.prepare('SELECT * FROM conversations ORDER BY last_seen_at DESC').all();
    console.log(JSON.stringify({ ok: true, rows }, null, 2));
  },
  'listing-add'() {
    db.prepare(`INSERT OR IGNORE INTO listings (product_key, title, price_minor, status, item_id, item_url, submitted_at, note)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(j(args.product), j(args.title), args['price-minor'] ? Number(args['price-minor']) : null,
        j(args.status || 'draft'), j(args['item-id']), j(args['item-url']), now(), j(args.note));
    console.log(JSON.stringify({ ok: true, product: args.product, status: args.status }));
  },
  'listing-list'() {
    const rows = args.product
      ? db.prepare('SELECT * FROM listings WHERE product_key=? ORDER BY id DESC').all(j(args.product))
      : db.prepare('SELECT * FROM listings ORDER BY id DESC').all();
    console.log(JSON.stringify({ ok: true, rows }, null, 2));
  },
  'order-upsert'() {
    db.prepare(`INSERT INTO orders (order_no, source, status, paid_at, product_hint, delivery_state, discovered_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(order_no) DO UPDATE SET source=COALESCE(excluded.source, source),
        status=COALESCE(excluded.status, status), paid_at=COALESCE(excluded.paid_at, paid_at),
        product_hint=COALESCE(excluded.product_hint, product_hint),
        delivery_state=COALESCE(excluded.delivery_state, delivery_state), updated_at=excluded.updated_at`)
      .run(j(args['order-no']), j(args.source), j(args.status), j(args['paid-at']),
        j(args['product-hint']), j(args['delivery-state']), now(), now());
    console.log(JSON.stringify({ ok: true, order_no: args['order-no'] }));
  },
  'order-list'() {
    const rows = args['delivery-state']
      ? db.prepare('SELECT * FROM orders WHERE delivery_state=? ORDER BY discovered_at DESC').all(j(args['delivery-state']))
      : db.prepare('SELECT * FROM orders ORDER BY discovered_at DESC').all();
    console.log(JSON.stringify({ ok: true, rows }, null, 2));
  },
  'delivery-add'() {
    try {
      db.prepare(`INSERT INTO deliveries (order_no, batch_ref, content_ref, action, outcome, note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(j(args['order-no']), j(args['batch-ref']), j(args['content-ref']), j(args.action), j(args.outcome || 'ok'), j(args.note), now());
      console.log(JSON.stringify({ ok: true }));
    } catch (e) {
      if (String(e.message).includes('UNIQUE')) {
        console.log(JSON.stringify({ ok: false, duplicate: true, order_no: args['order-no'], action: args.action }));
      } else throw e;
    }
  },
  'delivery-list'() {
    const rows = args['order-no']
      ? db.prepare('SELECT * FROM deliveries WHERE order_no=? ORDER BY id DESC').all(j(args['order-no']))
      : db.prepare('SELECT * FROM deliveries ORDER BY id DESC').all();
    console.log(JSON.stringify({ ok: true, rows }, null, 2));
  },
};

const fn = commands[cmd];
if (!fn) { console.error('unknown cmd: ' + cmd); process.exit(1); }
fn();
db.close();
