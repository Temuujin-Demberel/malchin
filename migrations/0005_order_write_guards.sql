-- A zero-row order write must roll back inventory reservations in the same batch.
CREATE TABLE order_write_guards (id TEXT PRIMARY KEY, applied INTEGER NOT NULL CHECK(applied=1)) STRICT;
