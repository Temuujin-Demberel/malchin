-- Read-only; requires marketplace migrations through 0008. Every anomaly
-- count below must be zero. Investigate privately; never repair automatically.
PRAGMA foreign_key_check;
PRAGMA quick_check;
SELECT COUNT(*) AS orphan_reservations FROM product_reservations r LEFT JOIN orders o ON o.reservation_id=r.id WHERE o.id IS NULL;
SELECT COUNT(*) AS inconsistent_releases FROM orders o JOIN product_reservations r ON r.id=o.reservation_id WHERE (o.status='cancelled')!=(r.released=1);
SELECT COUNT(*) AS mismatched_allocations FROM orders o JOIN product_reservations r ON r.id=o.reservation_id WHERE r.product_id!=o.product_id OR r.units!=o.quantity*CASE WHEN o.variant='whole' THEN 2 ELSE 1 END;
SELECT COUNT(*) AS incompatible_stock_units FROM orders o JOIN products p ON p.id=o.product_id WHERE (p.category='dairy')!=(o.variant='unit');
SELECT COUNT(*) AS insufficient_cancellation_headroom FROM products p WHERE p.stock_units+COALESCE((SELECT SUM(r.units) FROM product_reservations r JOIN orders o ON o.reservation_id=r.id WHERE r.product_id=p.id AND r.released=0 AND o.status!='completed'),0)>1000000;
SELECT COUNT(*) AS bad_order_totals FROM orders WHERE total!=unit_price*quantity+delivery_fee;
SELECT COUNT(*) AS product_guards FROM product_write_guards;
SELECT COUNT(*) AS order_guards FROM order_write_guards;
SELECT role,CASE WHEN phone IS NOT NULL THEN phone_verified ELSE email_verified END AS verified,COUNT(*) AS accounts FROM users GROUP BY role,verified;
SELECT status,payment_status,COUNT(*) AS orders FROM orders GROUP BY status,payment_status;
