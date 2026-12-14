-- Evidence only; no accounts payable, tax postings, payments or bank details.
CREATE TABLE IF NOT EXISTS commerce_supplier_invoice_evidence (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL UNIQUE REFERENCES commerce_supplier_orders(id),
 order_reference TEXT NOT NULL, supplier_id TEXT NOT NULL, invoice_reference TEXT NOT NULL,
 invoice_date TEXT NOT NULL, stated_pence INTEGER NOT NULL CHECK(stated_pence BETWEEN 1 AND 1000000000),
 approved_pence INTEGER NOT NULL CHECK(approved_pence>0), quantity INTEGER NOT NULL CHECK(quantity>0),
 basis_reference TEXT NOT NULL, note TEXT NOT NULL, submitted_by TEXT NOT NULL, submitted_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS commerce_supplier_invoice_reference ON commerce_supplier_invoice_evidence(supplier_id,lower(trim(invoice_reference)));
CREATE INDEX IF NOT EXISTS commerce_supplier_invoice_time ON commerce_supplier_invoice_evidence(submitted_at,id);
CREATE TABLE IF NOT EXISTS commerce_supplier_invoice_reviews (
 invoice_id TEXT PRIMARY KEY REFERENCES commerce_supplier_invoice_evidence(id),
 decision TEXT NOT NULL CHECK(decision IN('matched','exception')),
 receipt_id TEXT, note TEXT NOT NULL, reviewed_by TEXT NOT NULL, reviewed_at TEXT NOT NULL,
 CHECK((decision='matched' AND receipt_id IS NOT NULL) OR (decision='exception' AND receipt_id IS NULL))
);
