-- Explicit operator migration. Approval and publication are distinct append-only records.
CREATE TABLE IF NOT EXISTS commerce_publication_requests (
 id TEXT PRIMARY KEY, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_revision TEXT NOT NULL,
 release_id TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>0), quantity INTEGER NOT NULL CHECK(quantity>0),
 references_json TEXT NOT NULL CHECK(json_valid(references_json)), note TEXT NOT NULL,
 requested_by TEXT NOT NULL, requested_at TEXT NOT NULL, UNIQUE(product_id,product_revision,release_id)
);
CREATE TABLE IF NOT EXISTS commerce_publication_reviews (
 request_id TEXT PRIMARY KEY REFERENCES commerce_publication_requests(id), decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')),
 note TEXT NOT NULL, reviewed_by TEXT NOT NULL, reviewed_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS commerce_publication_events (
 id TEXT PRIMARY KEY, request_id TEXT NOT NULL UNIQUE REFERENCES commerce_publication_requests(id), release_id TEXT NOT NULL UNIQUE,
 actor TEXT NOT NULL, note TEXT NOT NULL, published_at TEXT NOT NULL
);
