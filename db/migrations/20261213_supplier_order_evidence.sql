-- Internal evidence register only; no supplier message, funds or inventory mutation.
CREATE TABLE IF NOT EXISTS commerce_supplier_orders (
 id TEXT PRIMARY KEY, purchase_id TEXT NOT NULL UNIQUE REFERENCES commerce_purchase_authorisations(id),
 reference TEXT NOT NULL UNIQUE, input_json TEXT NOT NULL CHECK(json_valid(input_json)), pins_json TEXT NOT NULL CHECK(json_valid(pins_json)),
 prepared_by TEXT NOT NULL, prepared_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS commerce_supplier_order_events (
 order_id TEXT NOT NULL REFERENCES commerce_supplier_orders(id), version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 4),
 state TEXT NOT NULL CHECK(state IN('prepared','issued-recorded','acknowledged','cancelled')),
 document_ref TEXT NOT NULL, note TEXT NOT NULL, actor TEXT NOT NULL, recorded_at TEXT NOT NULL,
 PRIMARY KEY(order_id,version), UNIQUE(order_id,state)
);
CREATE INDEX IF NOT EXISTS commerce_supplier_orders_time ON commerce_supplier_orders(prepared_at,id);
