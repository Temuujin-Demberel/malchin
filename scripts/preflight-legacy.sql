-- Read-only; compatible with 0001. Keep results in the private release record.
PRAGMA foreign_key_check;
PRAGMA quick_check;
SELECT name,type,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name;
SELECT COUNT(*) AS sellers FROM sellers;
SELECT COUNT(*) AS products FROM products;
SELECT is_sample,status,COUNT(*) AS products FROM products GROUP BY is_sample,status;
SELECT COUNT(*) AS legacy_prices_needing_review FROM products WHERE price=0 OR price>1000000000;
