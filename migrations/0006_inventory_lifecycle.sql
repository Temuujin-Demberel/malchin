-- Preserve all historical rows and stock. Completed allocations no longer need
-- cancellation headroom; cancellation and completion are terminal dispositions.
ALTER TABLE product_reservations ADD COLUMN consumed INTEGER NOT NULL DEFAULT 0 CHECK(consumed IN (0,1));
UPDATE product_reservations SET consumed=1 WHERE released=0 AND id IN (SELECT reservation_id FROM orders WHERE status='completed');
CREATE INDEX reservations_pending_product ON product_reservations(product_id,released,consumed);
CREATE TRIGGER reservation_terminal BEFORE UPDATE OF released,consumed ON product_reservations
WHEN OLD.released=1 OR OLD.consumed=1 OR (NEW.released=1 AND NEW.consumed=1) BEGIN
 SELECT RAISE(ABORT,'reservation_terminal');
END;
-- A restock must leave space to restore every outstanding allocation. When a
-- release trigger runs, its reservation is already marked released and excluded.
CREATE TRIGGER inventory_cancellation_capacity BEFORE UPDATE OF stock_units ON products
WHEN NEW.stock_units>OLD.stock_units AND NEW.stock_units+COALESCE((SELECT SUM(units) FROM product_reservations WHERE product_id=NEW.id AND released=0 AND consumed=0),0)>1000000 BEGIN
 SELECT RAISE(ABORT,'inventory_capacity');
END;
-- Historical reservations must never be returned into a different stock unit.
CREATE TRIGGER ordered_product_category BEFORE UPDATE OF category ON products
WHEN NEW.category!=OLD.category AND EXISTS(SELECT 1 FROM product_reservations WHERE product_id=OLD.id) BEGIN
 SELECT RAISE(ABORT,'ordered_product_category');
END;
