-- Apply only after base commerce tables and 20261212_receipt_stock_release.sql.
-- Conservative whole-SKU withdrawal. No automatic release of safety cases.
CREATE TABLE IF NOT EXISTS commerce_safety_cases (
 id TEXT PRIMARY KEY NOT NULL, sku TEXT NOT NULL UNIQUE,
 lot_reference TEXT NOT NULL, reason TEXT NOT NULL, reference TEXT NOT NULL,
 actor TEXT NOT NULL, opened_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS commerce_safety_case_time ON commerce_safety_cases(opened_at,id);
CREATE INDEX IF NOT EXISTS commerce_order_items_safety_sku ON commerce_order_items(sku,order_id);
CREATE INDEX IF NOT EXISTS commerce_order_items_safety_product ON commerce_order_items(product_id,order_id);
CREATE TRIGGER IF NOT EXISTS commerce_safety_open AFTER INSERT ON commerce_safety_cases
BEGIN
 UPDATE commerce_products SET active=0,updated_at=NEW.opened_at WHERE sku=NEW.sku;
 INSERT OR IGNORE INTO commerce_order_changes(id,order_id,field,previous,value,actor,created_at)
 SELECT 'safety:'||NEW.id||':'||i.order_id,i.order_id,'safety','review','Safety withdrawal: do not pack or dispatch',NEW.actor,NEW.opened_at
 FROM commerce_order_items i WHERE i.sku=NEW.sku OR substr(i.sku,1,length(NEW.sku)+2)=NEW.sku||'--'
 OR EXISTS(SELECT 1 FROM commerce_products p WHERE p.id=i.product_id AND p.sku=NEW.sku);
END;
CREATE TRIGGER IF NOT EXISTS commerce_safety_late_item AFTER INSERT ON commerce_order_items
BEGIN
 INSERT OR IGNORE INTO commerce_order_changes(id,order_id,field,previous,value,actor,created_at)
 SELECT 'safety:'||c.id||':'||NEW.order_id,NEW.order_id,'safety','review','Safety withdrawal: do not pack or dispatch','system',strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM commerce_safety_cases c WHERE NEW.sku=c.sku OR substr(NEW.sku,1,length(c.sku)+2)=c.sku||'--'
 OR EXISTS(SELECT 1 FROM commerce_products p WHERE p.id=NEW.product_id AND p.sku=c.sku);
END;
CREATE TRIGGER IF NOT EXISTS commerce_safety_no_republish BEFORE UPDATE OF active,sku ON commerce_products
WHEN NEW.active=1 AND EXISTS(SELECT 1 FROM commerce_safety_cases c WHERE c.sku=NEW.sku OR c.sku=OLD.sku)
BEGIN SELECT RAISE(ABORT,'Safety withdrawal blocks publication'); END;
CREATE TRIGGER IF NOT EXISTS commerce_safety_no_reinsert BEFORE INSERT ON commerce_products
WHEN NEW.active=1 AND EXISTS(SELECT 1 FROM commerce_safety_cases c WHERE c.sku=NEW.sku)
BEGIN SELECT RAISE(ABORT,'Safety withdrawal blocks publication'); END;
CREATE TRIGGER IF NOT EXISTS commerce_safety_no_stock_post BEFORE INSERT ON commerce_receipt_stock_releases
WHEN EXISTS(SELECT 1 FROM commerce_safety_cases c WHERE c.sku=NEW.sku)
BEGIN SELECT RAISE(ABORT,'Safety withdrawal blocks receipt stock posting'); END;
CREATE TRIGGER IF NOT EXISTS commerce_safety_no_dispatch BEFORE UPDATE OF status,fulfilment_status ON commerce_orders
WHEN ((NEW.status<>OLD.status AND NEW.status='completed') OR (NEW.fulfilment_status<>OLD.fulfilment_status AND NEW.fulfilment_status IN('packed','shipped','delivered')))
 AND EXISTS(SELECT 1 FROM commerce_order_changes h WHERE h.order_id=OLD.id AND h.field='safety')
BEGIN SELECT RAISE(ABORT,'Safety withdrawal blocks fulfilment'); END;
CREATE TRIGGER IF NOT EXISTS commerce_safety_case_immutable_update BEFORE UPDATE ON commerce_safety_cases
BEGIN SELECT RAISE(ABORT,'Safety case is immutable'); END;
CREATE TRIGGER IF NOT EXISTS commerce_safety_case_immutable_delete BEFORE DELETE ON commerce_safety_cases
BEGIN SELECT RAISE(ABORT,'Safety case is immutable'); END;
CREATE TRIGGER IF NOT EXISTS commerce_safety_audit_immutable_update BEFORE UPDATE ON commerce_order_changes
WHEN OLD.field='safety' BEGIN SELECT RAISE(ABORT,'Safety hold is immutable'); END;
CREATE TRIGGER IF NOT EXISTS commerce_safety_audit_immutable_delete BEFORE DELETE ON commerce_order_changes
WHEN OLD.field='safety' BEGIN SELECT RAISE(ABORT,'Safety hold is immutable'); END;
