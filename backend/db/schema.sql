-- =============================================================
-- Clemson Inventory — AUTHORITATIVE database schema.
-- =============================================================
-- This file is the single source of truth for the schema. It is concatenated
-- with db/import/seed-inventory.sql to produce db/init/dump.sql, which Docker
-- runs when the "pgdata" volume is first created:
--
--   cd backend && node db/import/xlsx-to-sql.js   # regenerates both files
--
-- Apply by hand to an existing database with:
--   psql -U postgres -d postgres -f backend/db/schema.sql
--
-- NOTE: identifiers are quoted and case-sensitive; "Received By" contains a
-- space, for backwards compatibility with the original sheet import.
-- =============================================================

SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;

DROP TABLE IF EXISTS public."Primary_inventory";
DROP TABLE IF EXISTS public."History";

-- -------------------------------------------------------------
-- Primary_inventory — live stock.
-- -------------------------------------------------------------
-- Keyed on a surrogate uuid. The old (LotNumber, ExpiryDate) key could not be
-- used: the real inventory has 14 rows where that pair collides (placeholder
-- lot numbers, blank lots, and genuinely distinct stock of the same lot).
--
-- Quantity is tracked one of two ways, discriminated by "CountBy":
--   CountBy <> 'level' -> "Quantity" + "QuantityUnit" hold a real count
--   CountBy  = 'level' -> "StockLevel" holds high/medium/low (eyeballed)
-- "QuantityUnit" is separate from "CountBy" because 6 items are counted
-- individually but stocked as unopened boxes (e.g. "3 boxes" of needles).
--
-- Restock thresholds mirror that, discriminated by "ParMode":
--   'count' -> "ParQuantity" + "ParUnit"
--   'level' -> "ParLevel"
--   'none'  -> never flag this item ("no reorder" in the sheet)
CREATE TABLE public."Primary_inventory" (
    "id"           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "ProductName"  text        NOT NULL,
    "Category"     text        NOT NULL,
    "LotNumber"    text,
    "RefNumber"    text,

    -- NULL expiry + NoExpiry=false means "unknown"; NoExpiry=true means the
    -- item genuinely does not expire (the sheet's 2099-01-01 sentinel).
    "ExpiryDate"   date,
    "NoExpiry"     boolean     NOT NULL DEFAULT false,

    "CountBy"      text        NOT NULL,
    "Quantity"     numeric,
    "QuantityUnit" text,
    "StockLevel"   text,

    "ParMode"      text        NOT NULL DEFAULT 'none',
    "ParQuantity"  numeric,
    "ParUnit"      text,
    "ParLevel"     text,

    -- Not present in the source spreadsheet. Seeded with sentinels so the
    -- columns can stay NOT NULL; the create form requires real values for new
    -- entries, and staff replace the sentinels as they handle each item.
    "Location"     text        NOT NULL DEFAULT 'Unassigned',
    "Received By"  text        NOT NULL DEFAULT 'Imported',
    "Supplier"     text        NOT NULL,
    "CLIAA"        boolean     NOT NULL DEFAULT false,

    CONSTRAINT "inv_countby_check"
        CHECK ("CountBy" IN ('individual', 'box', 'pack', 'sleeve', 'level')),
    CONSTRAINT "inv_qtyunit_check"
        CHECK ("QuantityUnit" IS NULL OR "QuantityUnit" IN ('individual', 'box', 'pack', 'sleeve')),
    CONSTRAINT "inv_stocklevel_check"
        CHECK ("StockLevel" IS NULL OR "StockLevel" IN ('high', 'medium', 'low')),
    CONSTRAINT "inv_parmode_check"
        CHECK ("ParMode" IN ('count', 'level', 'none')),
    CONSTRAINT "inv_parunit_check"
        CHECK ("ParUnit" IS NULL OR "ParUnit" IN ('individual', 'box', 'pack', 'sleeve')),
    CONSTRAINT "inv_parlevel_check"
        CHECK ("ParLevel" IS NULL OR "ParLevel" IN ('high', 'medium', 'low')),

    -- A row uses either the counted track or the level track, never both.
    CONSTRAINT "inv_count_mode_check" CHECK (
        ("CountBy" =  'level' AND "Quantity" IS NULL AND "QuantityUnit" IS NULL) OR
        ("CountBy" <> 'level' AND "StockLevel" IS NULL)
    ),
    CONSTRAINT "inv_par_mode_check" CHECK (
        ("ParMode" = 'count' AND "ParQuantity" IS NOT NULL AND "ParLevel" IS NULL) OR
        ("ParMode" = 'level' AND "ParLevel"    IS NOT NULL AND "ParQuantity" IS NULL) OR
        ("ParMode" = 'none'  AND "ParQuantity" IS NULL     AND "ParLevel" IS NULL)
    ),
    -- An item that never expires cannot also carry an expiry date.
    CONSTRAINT "inv_expiry_check"
        CHECK (NOT ("NoExpiry" AND "ExpiryDate" IS NOT NULL))
);

CREATE INDEX "inv_category_idx" ON public."Primary_inventory" ("Category");
CREATE INDEX "inv_expiry_idx"   ON public."Primary_inventory" ("ExpiryDate")
    WHERE "ExpiryDate" IS NOT NULL;
CREATE INDEX "inv_lot_idx"      ON public."Primary_inventory" ("LotNumber")
    WHERE "LotNumber" IS NOT NULL;

-- -------------------------------------------------------------
-- History — archive of depleted lots.
-- -------------------------------------------------------------
-- Mirrors Primary_inventory (minus the CHECK constraints, since archived rows
-- are frozen snapshots) and adds depleted_at. Gets its own surrogate id: the
-- previous table had none, forcing the UI to synthesise React keys from
-- lot+expiry, which collides for the same reason the old PK did.
CREATE TABLE public."History" (
    "id"           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "ProductName"  text        NOT NULL,
    "Category"     text        NOT NULL,
    "LotNumber"    text,
    "RefNumber"    text,
    "ExpiryDate"   date,
    "NoExpiry"     boolean     NOT NULL DEFAULT false,
    "CountBy"      text        NOT NULL,
    "Quantity"     numeric,
    "QuantityUnit" text,
    "StockLevel"   text,
    "ParMode"      text        NOT NULL DEFAULT 'none',
    "ParQuantity"  numeric,
    "ParUnit"      text,
    "ParLevel"     text,
    "Location"     text        NOT NULL DEFAULT 'Unassigned',
    "Received By"  text        NOT NULL DEFAULT 'Imported',
    "Supplier"     text        NOT NULL,
    "CLIAA"        boolean     NOT NULL DEFAULT false,
    "depleted_at"  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "hist_depleted_at_idx" ON public."History" ("depleted_at" DESC);
