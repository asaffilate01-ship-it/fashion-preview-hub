-- Explicit operator migration. Single full-delivery posting ledger for verified-size apparel.
CREATE TABLE IF NOT EXISTS commerce_receipt_stock_releases (
 id TEXT PRIMARY KEY NOT NULL, receipt_id TEXT NOT NULL UNIQUE, purchase_id TEXT NOT NULL UNIQUE,
 supplier_id TEXT NOT NULL, lot_key TEXT NOT NULL, sku TEXT NOT NULL, inspection_id TEXT NOT NULL,
 inspection_version INTEGER NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0 AND quantity<=100000),
 counts_json TEXT NOT NULL CHECK(json_valid(counts_json)), evidence_json TEXT NOT NULL CHECK(json_valid(evidence_json)),
 note TEXT NOT NULL, actor TEXT NOT NULL, posted_at TEXT NOT NULL, UNIQUE(supplier_id,lot_key)
);
