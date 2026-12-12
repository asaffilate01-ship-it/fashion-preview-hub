-- Explicit operator migration. No stock movement, order, or payment schema changes.
CREATE TABLE IF NOT EXISTS commerce_purchase_authorisations (
 id TEXT PRIMARY KEY, costing_id TEXT NOT NULL, costing_version INTEGER NOT NULL CHECK(costing_version>=1),
 supplier_id TEXT NOT NULL, supplier_version INTEGER NOT NULL CHECK(supplier_version>=1),
 sample_id TEXT NOT NULL, sample_version INTEGER NOT NULL CHECK(sample_version>=1),
 input_json TEXT NOT NULL, pins_json TEXT NOT NULL, requested_by TEXT NOT NULL, requested_at TEXT NOT NULL,
 UNIQUE(costing_id,costing_version)
);
CREATE TABLE IF NOT EXISTS commerce_purchase_reviews (
 request_id TEXT PRIMARY KEY REFERENCES commerce_purchase_authorisations(id),
 decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')), note TEXT NOT NULL,
 reviewed_by TEXT NOT NULL, reviewed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS commerce_purchase_authorisations_time ON commerce_purchase_authorisations(requested_at,id);
