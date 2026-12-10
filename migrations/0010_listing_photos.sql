-- Catalog owns photo metadata. R2 operations are reconciled separately; never rewrite prior migrations.
CREATE TABLE listing_photos (
 id TEXT PRIMARY KEY, seller_id INTEGER NOT NULL REFERENCES sellers(id),
 object_key TEXT NOT NULL UNIQUE, digest TEXT NOT NULL,
 byte_size INTEGER NOT NULL CHECK(byte_size BETWEEN 1 AND 5242880),
 state TEXT NOT NULL CHECK(state IN ('uploading','ready','deleting','deleted')), deleted_at INTEGER,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX listing_photos_cleanup ON listing_photos(state,created_at);
CREATE TABLE photo_upload_limits (
 seller_id INTEGER PRIMARY KEY REFERENCES sellers(id), count INTEGER NOT NULL, expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX products_image ON products(image);
-- Attachment and garbage-collection claims serialize in D1. A claimed or foreign photo cannot attach.
CREATE TRIGGER product_photo_insert BEFORE INSERT ON products
WHEN NEW.image LIKE '/images/uploads/%' BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM listing_photos WHERE '/images/uploads/'||id=NEW.image AND seller_id=NEW.seller_id AND state='ready') THEN RAISE(ABORT,'photo_unavailable') END;
END;
CREATE TRIGGER product_photo_update BEFORE UPDATE OF image,seller_id ON products
WHEN NEW.image LIKE '/images/uploads/%' BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM listing_photos WHERE '/images/uploads/'||id=NEW.image AND seller_id=NEW.seller_id AND state='ready') THEN RAISE(ABORT,'photo_unavailable') END;
END;
CREATE TRIGGER protect_attached_photo BEFORE UPDATE OF state ON listing_photos
WHEN NEW.state!='ready' AND EXISTS(SELECT 1 FROM products WHERE image='/images/uploads/'||OLD.id) BEGIN
 SELECT RAISE(ABORT,'photo_attached');
END;
CREATE TRIGGER protect_photo_delete BEFORE DELETE ON listing_photos
WHEN EXISTS(SELECT 1 FROM products WHERE image='/images/uploads/'||OLD.id) BEGIN
 SELECT RAISE(ABORT,'photo_attached');
END;
CREATE TRIGGER retire_replaced_photo AFTER UPDATE OF image ON products
WHEN OLD.image!=NEW.image BEGIN
 UPDATE listing_photos SET state='deleting' WHERE '/images/uploads/'||id=OLD.image AND NOT EXISTS(SELECT 1 FROM products WHERE image=OLD.image);
END;
CREATE TRIGGER retire_deleted_product_photo AFTER DELETE ON products BEGIN
 UPDATE listing_photos SET state='deleting' WHERE '/images/uploads/'||id=OLD.image AND NOT EXISTS(SELECT 1 FROM products WHERE image=OLD.image);
END;
