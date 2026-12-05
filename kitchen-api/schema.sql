-- PIYO Grill & Restaurant — Cloudflare D1 Kitchen, Delivery & SMS Orders Schema

CREATE TABLE IF NOT EXISTS order_counter (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_number INTEGER NOT NULL
);

INSERT OR IGNORE INTO order_counter (id, last_number) VALUES (1, 426);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number INTEGER NOT NULL,
  order_type TEXT NOT NULL,
  table_number TEXT,
  customer TEXT NOT NULL DEFAULT '',
  phone TEXT,
  delivery_zone_id TEXT,
  delivery_zone TEXT,
  delivery_address TEXT,
  delivery_landmark TEXT,
  delivery_lat REAL,
  delivery_lng REAL,
  delivery_eta TEXT,
  delivery_fee INTEGER NOT NULL DEFAULT 0,
  discount_amount INTEGER NOT NULL DEFAULT 0,
  promo_code TEXT,
  total INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT,
  payment_ref TEXT,
  scheduled_for TEXT,
  rider_name TEXT,
  rider_phone TEXT,
  rider_lat REAL,
  rider_lng REAL,
  rider_progress INTEGER NOT NULL DEFAULT 0,
  rider_checkpoint TEXT,
  dispatched_at TEXT,
  sms_notified_status TEXT,
  sms_notified_at TEXT,
  sms_notified_via TEXT,
  notes TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
