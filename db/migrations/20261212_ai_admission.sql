-- Explicit migration for cross-worker daily request ceilings. No personal data or provider responses.
CREATE TABLE IF NOT EXISTS commerce_ai_daily_admissions (
 service TEXT NOT NULL CHECK(service IN ('try-on','concierge')),
 utc_day TEXT NOT NULL CHECK(length(utc_day)=10),
 admitted INTEGER NOT NULL CHECK(admitted>=1 AND admitted<=10000),
 PRIMARY KEY(service,utc_day)
);
