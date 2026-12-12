-- Explicit operator migration. No personal contact, customer identity, price, order or payment data.
CREATE TABLE IF NOT EXISTS commerce_partner_trade_requests (
 id TEXT PRIMARY KEY, partner_id TEXT NOT NULL, external_id TEXT NOT NULL,
 division TEXT NOT NULL, request_json TEXT NOT NULL CHECK(json_valid(request_json)),
 received_at TEXT NOT NULL, utc_day TEXT NOT NULL CHECK(length(utc_day)=10),
 UNIQUE(partner_id,external_id)
);
CREATE INDEX IF NOT EXISTS commerce_partner_trade_day ON commerce_partner_trade_requests(partner_id,utc_day);
CREATE INDEX IF NOT EXISTS commerce_partner_trade_received ON commerce_partner_trade_requests(received_at,id);
CREATE TABLE IF NOT EXISTS commerce_partner_trade_reviews (
 request_id TEXT PRIMARY KEY REFERENCES commerce_partner_trade_requests(id),
 decision TEXT NOT NULL CHECK(decision IN ('follow-up','declined')), note TEXT NOT NULL,
 reviewed_by TEXT NOT NULL, reviewed_at TEXT NOT NULL
);
