-- Migration: add nullable "Category" column (Mobile / Clinic) to inventory tables.
-- Safe to run multiple times. Only needed for databases created before this
-- column existed; fresh volumes pick it up from db/init/dump.sql automatically.
--
-- Apply against a running stack:
--   docker compose exec -T db psql -U postgres -d postgres -f - < backend/db/migrations/add-category.sql

ALTER TABLE "Primary_inventory" ADD COLUMN IF NOT EXISTS "Category" TEXT;
ALTER TABLE "History"           ADD COLUMN IF NOT EXISTS "Category" TEXT;

-- Storage Type (Box / Individual)
ALTER TABLE "Primary_inventory" ADD COLUMN IF NOT EXISTS "StorageType" TEXT;
ALTER TABLE "History"           ADD COLUMN IF NOT EXISTS "StorageType" TEXT;
