-- Stock uses half-animal units for livestock, item units for dairy.
ALTER TABLE products ADD COLUMN stock_units INTEGER NOT NULL DEFAULT 0 CHECK(stock_units BETWEEN 0 AND 1000000);
ALTER TABLE products ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN weight_kg INTEGER NOT NULL DEFAULT 0 CHECK(weight_kg BETWEEN 0 AND 2000);
ALTER TABLE products ADD COLUMN age_months INTEGER NOT NULL DEFAULT 0 CHECK(age_months BETWEEN 0 AND 600);
ALTER TABLE products ADD COLUMN locality TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN pickup_enabled INTEGER NOT NULL DEFAULT 1 CHECK(pickup_enabled IN (0,1));
ALTER TABLE products ADD COLUMN delivery_enabled INTEGER NOT NULL DEFAULT 0 CHECK(delivery_enabled IN (0,1));
ALTER TABLE products ADD COLUMN delivery_fee INTEGER NOT NULL DEFAULT 0 CHECK(delivery_fee BETWEEN 0 AND 1000000000);
ALTER TABLE products ADD COLUMN moderated INTEGER NOT NULL DEFAULT 0 CHECK(moderated IN (0,1));
ALTER TABLE products ADD COLUMN creation_key TEXT;
CREATE UNIQUE INDEX products_creation_key ON products(creation_key);
CREATE TABLE product_write_guards (id TEXT PRIMARY KEY, applied INTEGER NOT NULL CHECK(applied=1)) STRICT;
CREATE TABLE product_variants (
 product_id INTEGER NOT NULL REFERENCES products(id), code TEXT NOT NULL CHECK(code IN ('whole','half','unit')),
 price INTEGER NOT NULL CHECK(price BETWEEN 1 AND 1000000000),
 stock_cost INTEGER NOT NULL CHECK((code='whole' AND stock_cost=2) OR (code IN ('half','unit') AND stock_cost=1)),
 PRIMARY KEY(product_id,code)
) STRICT;
CREATE TABLE product_reservations (
 id TEXT PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id),
 units INTEGER NOT NULL CHECK(units BETWEEN 1 AND 200), released INTEGER NOT NULL DEFAULT 0 CHECK(released IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
-- The stock mutation and invariant belong to Catalog. Failed allocation aborts the whole D1 batch.
CREATE TRIGGER reserve_product_stock AFTER INSERT ON product_reservations BEGIN
 UPDATE products SET stock_units=stock_units-NEW.units,version=version+1 WHERE id=NEW.product_id AND stock_units>=NEW.units;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'stock_unavailable') END;
END;
CREATE TRIGGER release_product_stock AFTER UPDATE OF released ON product_reservations WHEN OLD.released=0 AND NEW.released=1 BEGIN
 UPDATE products SET stock_units=stock_units+NEW.units,version=version+1 WHERE id=NEW.product_id;
END;
CREATE TABLE orders (
 id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES users(id), seller_id INTEGER NOT NULL REFERENCES sellers(id),
 product_id INTEGER NOT NULL REFERENCES products(id), reservation_id TEXT NOT NULL UNIQUE REFERENCES product_reservations(id),
 idempotency_key TEXT NOT NULL, fingerprint TEXT NOT NULL,
 title TEXT NOT NULL, variant TEXT NOT NULL CHECK(variant IN ('whole','half','unit')), quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 100),
 unit_price INTEGER NOT NULL CHECK(unit_price>0), delivery_fee INTEGER NOT NULL CHECK(delivery_fee>=0),
 total INTEGER NOT NULL CHECK(total=unit_price*quantity+delivery_fee AND total<=101000000000),
 fulfillment TEXT NOT NULL CHECK(fulfillment IN ('pickup','delivery')), locality TEXT NOT NULL,
 contact_name TEXT NOT NULL, contact_phone TEXT NOT NULL, delivery_address TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK(status IN ('pending_confirmation','confirmed','ready','out_for_delivery','completed','cancelled')),
 payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status='unpaid'),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(customer_id,idempotency_key)
) STRICT;
CREATE INDEX orders_customer ON orders(customer_id,created_at);
CREATE INDEX orders_seller ON orders(seller_id,created_at);
CREATE TRIGGER immutable_order_snapshot BEFORE UPDATE OF customer_id,seller_id,product_id,reservation_id,idempotency_key,fingerprint,title,variant,quantity,unit_price,delivery_fee,total,fulfillment,locality,contact_name,contact_phone,delivery_address,payment_status ON orders BEGIN
 SELECT RAISE(ABORT,'immutable_order_snapshot');
END;
