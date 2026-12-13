-- Explicit opt-in tracking; never retrospectively link guest records.
CREATE TABLE IF NOT EXISTS commerce_pro_account_links (
 id TEXT PRIMARY KEY, question_id TEXT NOT NULL UNIQUE REFERENCES commerce_questions(id) ON DELETE CASCADE,
 owner_email TEXT NOT NULL CHECK(owner_email=lower(trim(owner_email))), request_id TEXT NOT NULL,
 fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64),
 department TEXT NOT NULL, category TEXT NOT NULL, product TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10000), created_at TEXT NOT NULL,
 UNIQUE(owner_email,request_id)
);
CREATE INDEX IF NOT EXISTS commerce_pro_account_owner_page ON commerce_pro_account_links(owner_email,created_at,id);
