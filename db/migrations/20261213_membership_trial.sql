-- Explicit additive migration. Test-mode points only, independent from marketing.
CREATE TABLE IF NOT EXISTS commerce_memberships (
 customer_email TEXT PRIMARY KEY CHECK(customer_email=lower(trim(customer_email))),
 revision INTEGER NOT NULL CHECK(revision>=1 AND revision<=2147483647),
 active INTEGER NOT NULL CHECK(active IN(0,1)), terms_version TEXT NOT NULL,
 joined_at TEXT, changed_at TEXT NOT NULL,
 CHECK((active=1 AND joined_at IS NOT NULL) OR (active=0 AND joined_at IS NULL))
);
CREATE TABLE IF NOT EXISTS commerce_membership_events (
 customer_email TEXT NOT NULL, revision INTEGER NOT NULL, active INTEGER NOT NULL CHECK(active IN(0,1)),
 terms_version TEXT NOT NULL, changed_at TEXT NOT NULL, PRIMARY KEY(customer_email,revision)
);
CREATE TRIGGER IF NOT EXISTS commerce_membership_insert AFTER INSERT ON commerce_memberships
BEGIN INSERT INTO commerce_membership_events VALUES(NEW.customer_email,NEW.revision,NEW.active,NEW.terms_version,NEW.changed_at); END;
CREATE TRIGGER IF NOT EXISTS commerce_membership_update AFTER UPDATE ON commerce_memberships
BEGIN INSERT INTO commerce_membership_events VALUES(NEW.customer_email,NEW.revision,NEW.active,NEW.terms_version,NEW.changed_at); END;
CREATE TABLE IF NOT EXISTS commerce_trial_points (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL, order_number TEXT NOT NULL,
 customer_email TEXT NOT NULL CHECK(customer_email=lower(trim(customer_email))),
 kind TEXT NOT NULL CHECK(kind IN('credit','reverse')), points INTEGER NOT NULL CHECK(points<>0 AND abs(points)<=100000000),
 rate INTEGER NOT NULL CHECK(rate BETWEEN 1 AND 100), paid_pence INTEGER NOT NULL CHECK(paid_pence>0),
 refund_pence INTEGER NOT NULL CHECK(refund_pence>=0 AND refund_pence<=paid_pence),
 membership_revision INTEGER NOT NULL CHECK(membership_revision>=1), evidence_at TEXT NOT NULL,
 note TEXT NOT NULL, actor TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(order_id,kind),
 CHECK((kind='credit' AND points>0 AND refund_pence=0) OR (kind='reverse' AND points<0 AND refund_pence>0))
);
CREATE INDEX IF NOT EXISTS commerce_trial_points_owner ON commerce_trial_points(customer_email,created_at,id);
