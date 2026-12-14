-- Evidence-only observations: no payment, payout, refund, accounting or stock status writes.
CREATE TABLE IF NOT EXISTS commerce_refund_observations (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL, order_number TEXT NOT NULL,
 mode TEXT NOT NULL CHECK(mode IN('test','live')), paid_pence INTEGER NOT NULL CHECK(paid_pence>0),
 confirmed_pence INTEGER NOT NULL CHECK(confirmed_pence>=0), pending_pence INTEGER NOT NULL CHECK(pending_pence>=0),
 successful_count INTEGER NOT NULL CHECK(successful_count>=0), pending_count INTEGER NOT NULL CHECK(pending_count>=0),
 failed_count INTEGER NOT NULL CHECK(failed_count>=0), canceled_count INTEGER NOT NULL CHECK(canceled_count>=0),
 observed_at TEXT NOT NULL, recorded_at TEXT NOT NULL, local_payment_status TEXT NOT NULL,
 order_revision TEXT NOT NULL, discrepancy INTEGER NOT NULL CHECK(discrepancy IN(0,1)),
 note TEXT NOT NULL, actor TEXT NOT NULL,
 CHECK(confirmed_pence+pending_pence<=paid_pence),
 CHECK(successful_count+pending_count+failed_count+canceled_count<=500)
);
CREATE INDEX IF NOT EXISTS commerce_refund_observation_order ON commerce_refund_observations(order_id,recorded_at,id);
CREATE INDEX IF NOT EXISTS commerce_refund_observation_number ON commerce_refund_observations(order_number,recorded_at,id);
CREATE TRIGGER IF NOT EXISTS commerce_refund_observation_immutable_update BEFORE UPDATE ON commerce_refund_observations
BEGIN SELECT RAISE(ABORT,'Refund observation is immutable'); END;
CREATE TRIGGER IF NOT EXISTS commerce_refund_observation_immutable_delete BEFORE DELETE ON commerce_refund_observations
BEGIN SELECT RAISE(ABORT,'Refund observation is immutable'); END;
