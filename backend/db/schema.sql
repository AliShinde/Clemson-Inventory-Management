-- =============================================================
-- Clemson Inventory - database schema (FALLBACK)
-- =============================================================
-- This file is inferred from the application code. The AUTHORITATIVE way to
-- recreate the schema on a new laptop is to dump it from the working database:
--
--   pg_dump -s -U postgres -d postgres \
--     -t '"Primary_inventory"' -t '"History"' > backend/db/schema.sql
--
-- (add a data dump without -s if existing inventory should be migrated too.)
--
-- Apply this file with:
--   psql -U postgres -d postgres -f backend/db/schema.sql
--
-- NOTE: identifiers are quoted and case-sensitive; "Received By" contains a space.
-- Column types below are a best guess from code usage — verify against the
-- live database before relying on them.
-- =============================================================

CREATE TABLE IF NOT EXISTS "Primary_inventory" (
    "id"          BIGSERIAL PRIMARY KEY,
    "ItemNumber"  TEXT        NOT NULL,
    "LotNumber"   TEXT        NOT NULL,
    "ProductName" TEXT        NOT NULL,
    "ExpiryDate"  DATE        NOT NULL,
    "Quantity"    INTEGER     NOT NULL,
    "Location"    TEXT        NOT NULL,
    "Received By" TEXT        NOT NULL,
    "Supplier"    TEXT        NOT NULL,
    "CLIAA"       BOOLEAN     NOT NULL DEFAULT FALSE,
    "StorageType" TEXT,
    "Threshold"   INTEGER     NOT NULL DEFAULT 5,
    "Category"    TEXT,
    CONSTRAINT "Primary_inventory_lot_expiry_key" UNIQUE ("LotNumber", "ExpiryDate")
);

CREATE TABLE IF NOT EXISTS "History" (
    "id"          BIGSERIAL PRIMARY KEY,
    "ItemNumber"  TEXT        NOT NULL,
    "LotNumber"   TEXT        NOT NULL,
    "ProductName" TEXT        NOT NULL,
    "ExpiryDate"  DATE        NOT NULL,
    "Quantity"    INTEGER     NOT NULL DEFAULT 0,
    "Location"    TEXT        NOT NULL,
    "Received By" TEXT        NOT NULL,
    "Supplier"    TEXT        NOT NULL,
    "CLIAA"       BOOLEAN     NOT NULL DEFAULT FALSE,
    "Category"    TEXT,
    "StorageType" TEXT,
    "depleted_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
