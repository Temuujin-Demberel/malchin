-- Preserve legacy display names; do not guess how existing names should split.
ALTER TABLE users ADD COLUMN first_name TEXT CHECK(first_name IS NULL OR length(trim(first_name)) BETWEEN 1 AND 49);
ALTER TABLE users ADD COLUMN last_name TEXT CHECK(last_name IS NULL OR length(trim(last_name)) BETWEEN 1 AND 49);
ALTER TABLE seller_applications ADD COLUMN first_name TEXT CHECK(first_name IS NULL OR length(trim(first_name)) BETWEEN 1 AND 49);
ALTER TABLE seller_applications ADD COLUMN last_name TEXT CHECK(last_name IS NULL OR length(trim(last_name)) BETWEEN 1 AND 49);
