-- Explicit operator migration. Customer-owned saved designs and audited email preferences.
CREATE TABLE IF NOT EXISTS commerce_customer_edits (
 customer_email TEXT PRIMARY KEY CHECK(customer_email=lower(trim(customer_email))),
 revision INTEGER NOT NULL CHECK(revision>=1 AND revision<=2147483647),
 slugs_json TEXT NOT NULL CHECK(json_valid(slugs_json) AND json_type(slugs_json)='array' AND json_array_length(slugs_json)<=50),
 updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS commerce_launch_preferences (
 customer_email TEXT PRIMARY KEY CHECK(customer_email=lower(trim(customer_email))),
 revision INTEGER NOT NULL CHECK(revision>=1 AND revision<=2147483647),
 opted_in INTEGER NOT NULL CHECK(opted_in IN (0,1)),
 consent_version TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS commerce_launch_preference_events (
 customer_email TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>=1),
 opted_in INTEGER NOT NULL CHECK(opted_in IN (0,1)), consent_version TEXT NOT NULL,
 recorded_at TEXT NOT NULL, PRIMARY KEY(customer_email,revision)
);
CREATE TRIGGER IF NOT EXISTS commerce_launch_preference_insert AFTER INSERT ON commerce_launch_preferences
BEGIN
 INSERT INTO commerce_launch_preference_events(customer_email,revision,opted_in,consent_version,recorded_at)
 VALUES(NEW.customer_email,NEW.revision,NEW.opted_in,NEW.consent_version,NEW.updated_at);
END;
CREATE TRIGGER IF NOT EXISTS commerce_launch_preference_update AFTER UPDATE ON commerce_launch_preferences
BEGIN
 INSERT INTO commerce_launch_preference_events(customer_email,revision,opted_in,consent_version,recorded_at)
 VALUES(NEW.customer_email,NEW.revision,NEW.opted_in,NEW.consent_version,NEW.updated_at);
END;
