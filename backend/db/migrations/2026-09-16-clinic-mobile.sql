--
-- Migration 2026-09-16 — Category becomes Clinic / Mobile, and the mobile
-- clinic inventory is seeded.
-- =============================================================
-- Two changes, for a database that already holds real data. On a fresh volume
-- db/init/dump.sql does both already; do NOT run this there.
--
--   1. "Category" stops being the medical classification (Needles/Syringes,
--      Sutures, Cleaning/PPE, …) and becomes which inventory the item belongs
--      to: 'Clinic' or 'Mobile'. Every row already in the database came from
--      "Categorized Inventory.xlsx", so every one of them is 'Clinic'.
--      The medical classification is deliberately discarded — it is not moved
--      to another column. Take a backup first if you may want it back.
--
--   2. The 46 rows of "Categorized Mobile Clinic Inventory.xlsx" are inserted
--      as 'Mobile'. "Location" and "Received By" keep their import sentinels
--      ('Unassigned' / 'Imported'); staff fill in a real location per item.
--
-- The VALUES below are GENERATED — they are the 'Mobile' rows of
-- db/import/seed-inventory.sql verbatim, so this migration and a fresh
-- install seed byte-identical data. Regenerate both with
--   cd backend && node db/import/xlsx-to-sql.js
-- rather than editing this file by hand.
--
-- Safe to run twice: step 1 skips rows already reclassified, and step 2 is
-- guarded on there being no 'Mobile' rows yet.
--
-- Apply (back up first — see db/README.md):
--   docker compose exec -T db psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
--     -f - < backend/db/migrations/2026-09-16-clinic-mobile.sql
-- =============================================================

BEGIN;

-- 1. Everything already here is the fixed clinic's stock. --------------------
-- The WHERE clause is what makes a second run a no-op; it also leaves alone
-- any row an operator has already set by hand.
UPDATE public."Primary_inventory"
   SET "Category" = 'Clinic'
 WHERE "Category" NOT IN ('Clinic', 'Mobile');

-- Archived rows carry "Category" too, and would otherwise keep dangling
-- medical names the UI can no longer filter on.
UPDATE public."History"
   SET "Category" = 'Clinic'
 WHERE "Category" NOT IN ('Clinic', 'Mobile');

-- 2. Seed the mobile clinic, once. -------------------------------------------
-- Staged through a temp table so the VALUES list needs no explicit casts:
-- LIKE copies the column types from the real table. "id" is not inserted, so
-- the target table's gen_random_uuid() default supplies it.
CREATE TEMP TABLE mobile_seed
	(LIKE public."Primary_inventory" INCLUDING DEFAULTS) ON COMMIT DROP;

INSERT INTO mobile_seed
	("ProductName", "Category", "LotNumber", "RefNumber", "ExpiryDate",
		"NoExpiry", "CountBy", "Quantity", "QuantityUnit", "StockLevel",
		"ParMode", "ParQuantity", "ParUnit", "ParLevel", "Location",
		"Received By", "Supplier", "CLIAA")
VALUES
	('Kleenex', 'Mobile', NULL, NULL, NULL, true, 'box', 18, 'box', NULL, 'count', 1, 'box', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Nitrile Thin Powder Gloves Small', 'Mobile', '959107602', '002-0060', NULL, true, 'box', 4, 'box', NULL, 'count', 1, 'box', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Lavender Nitrile Gloves Medium', 'Mobile', 'YA5145ZZA_07AX', '52818', '2030-04-30', false, 'box', 4, 'box', NULL, 'count', 1, 'box', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Criterion Nitrile Gloves Large', 'Mobile', '65670321', '111-8537', NULL, true, 'box', 0, 'box', NULL, 'count', 1, 'box', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Biohazard Sharp Safety Box', 'Mobile', '3881018', '8970', NULL, true, 'individual', 1, 'individual', NULL, 'count', 3, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Capes', 'Mobile', NULL, NULL, NULL, true, 'level', NULL, NULL, 'low', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Drapes', 'Mobile', NULL, NULL, NULL, true, 'level', NULL, NULL, 'medium', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Biohazard Lab Bags', 'Mobile', NULL, NULL, NULL, true, 'level', NULL, NULL, 'high', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Cavi Wipes', 'Mobile', 'WI-25-1170PB', '13-1100', '2028-06-01', false, 'individual', 0, 'individual', NULL, 'count', 1, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('3M Respirators', 'Mobile', 'R243375', 'B16FA50EBF', NULL, true, 'individual', 12, 'individual', NULL, 'count', 5, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('N150 N95 Respirator', 'Mobile', '709', NULL, NULL, true, 'individual', 1, 'individual', NULL, 'count', 1, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('BD Eclipse Injection Needle', 'Mobile', '1175625', '305759', '2026-06-30', false, 'individual', 50, 'individual', NULL, 'count', 20, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('BD Vacutainer Safety-Lak Butterfly needles 22G', 'Mobile', '24F07B1', '368608', '2027-05-31', false, 'level', NULL, NULL, 'high', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('BD Vacutainer Safety-Lak Butterfly needles 21G', 'Mobile', '24G2481', '368607', '2027-06-30', false, 'level', NULL, NULL, 'high', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Safety Winged Blood Colletion Needles', 'Mobile', '53111010', '570-0734', '2028-11-06', false, 'level', NULL, NULL, 'medium', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Sol-Care Safety Needle', 'Mobile', '7111014', 'SN2510', '2026-10-31', false, 'level', NULL, NULL, 'high', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Surgical Lubricant', 'Mobile', '34776', '281020537', '2027-07-31', false, 'individual', 9, 'individual', NULL, 'count', 2, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Tipped OBGYN Applicators', 'Mobile', NULL, '808', NULL, true, 'box', 5, 'box', NULL, 'count', 1, 'box', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Small Speculums', 'Mobile', NULL, '59000', NULL, true, 'level', NULL, NULL, 'high', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Medium Speculums', 'Mobile', NULL, '59001', NULL, true, 'level', NULL, NULL, 'low', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Large Speculums', 'Mobile', NULL, '59004', NULL, true, 'level', NULL, NULL, 'high', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('MedScand Sample Collection Kit', 'Mobile', NULL, '51491-001', NULL, true, 'pack', 3, 'pack', NULL, 'count', 1, 'pack', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Cytology Brushed 7 3/4"', 'Mobile', '2204220006', '1010', NULL, true, 'box', 1, 'box', NULL, 'count', 1, 'box', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Large Cotton Balls', 'Mobile', NULL, '802', NULL, true, 'level', NULL, NULL, 'high', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Lancets', 'Mobile', NULL, NULL, NULL, true, 'level', NULL, NULL, 'high', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Non-Woven Gauze Sponges 2X2"', 'Mobile', '6052506005', 'PRM25224', NULL, true, 'box', 3, 'box', NULL, 'count', 1, 'box', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Vacucontainer', 'Mobile', NULL, NULL, NULL, true, 'level', NULL, NULL, 'high', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Purple Top Frozen Specimen Tube', 'Mobile', NULL, '367861', NULL, true, 'level', NULL, NULL, 'medium', 'none', NULL, NULL, NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Urine Cups', 'Mobile', NULL, NULL, NULL, true, 'level', NULL, NULL, 'low', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'LabCorp', false),
	('HemoCue Hb 801', 'Mobile', '2501683', '111902', '2027-05-30', false, 'box', 3, 'box', NULL, 'count', 1, 'box', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Pediatric Use Specula', 'Mobile', '101116863', '901001', NULL, true, 'sleeve', 14, 'sleeve', NULL, 'count', 1, 'sleeve', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Adult Single Use Specula', 'Mobile', '101125590P', '901001', NULL, true, 'sleeve', 24, 'sleeve', NULL, 'count', 1, 'sleeve', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Urine Transfer Pippettes', 'Mobile', NULL, 'CHBIWUS100', NULL, true, 'level', NULL, NULL, 'low', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('Transfer Pipettes', 'Mobile', NULL, NULL, NULL, true, 'level', NULL, NULL, 'medium', 'level', NULL, NULL, 'low', 'Unassigned', 'Imported', 'Henry Schein', false),
	('HemoCult SENSA Envelopes', 'Mobile', '50142D', '64130', '2026-11-30', false, 'box', 1, 'box', NULL, 'count', 1, 'box', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('LabCorp Transfer Kits', 'Mobile', '23145', '137661', NULL, true, 'individual', 4, 'individual', NULL, 'count', 1, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Pediatric Urine Collector', 'Mobile', '003', '556760', NULL, true, 'individual', 3, 'individual', NULL, 'count', 1, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Castile Soap Towelette', 'Mobile', '12400493', NULL, NULL, true, 'individual', 22, 'individual', NULL, 'count', 2, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('LabCorp Paper', 'Mobile', NULL, NULL, NULL, true, 'pack', 2, 'pack', NULL, 'count', 1, 'pack', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Regular Copy Paper', 'Mobile', NULL, NULL, NULL, true, 'pack', 1, 'pack', NULL, 'count', 1, 'pack', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('LabCorp Group A Strep Rapid Antigen Screen', 'Mobile', '2400931', NULL, '2027-03-06', false, 'individual', 13, 'individual', NULL, 'count', 3, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('LabCorp Urine Specimen Kit', 'Mobile', '904426V', NULL, '2026-07-31', false, 'individual', 0, 'individual', NULL, 'count', 3, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('FLOQ Swabs with Molded break point', 'Mobile', '2316703', NULL, '2026-11-14', false, 'level', NULL, NULL, 'medium', 'count', 3, NULL, NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Tuning Forks', 'Mobile', '1152314506', NULL, NULL, true, 'individual', 3, 'individual', NULL, 'count', 1, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('Taylor Hammer', 'Mobile', '2411N014', NULL, NULL, true, 'individual', 3, 'individual', NULL, 'count', 1, 'individual', NULL, 'Unassigned', 'Imported', 'Henry Schein', false),
	('ThinPrep Pap Test', 'Mobile', '6063AA', '70097-001', '2028-03-04', false, 'individual', 12, 'individual', NULL, 'count', 3, 'individual', NULL, 'Unassigned', 'Imported', 'Hologic', false);
INSERT INTO public."Primary_inventory"
	("ProductName", "Category", "LotNumber", "RefNumber", "ExpiryDate",
		"NoExpiry", "CountBy", "Quantity", "QuantityUnit", "StockLevel",
		"ParMode", "ParQuantity", "ParUnit", "ParLevel", "Location",
		"Received By", "Supplier", "CLIAA")
SELECT
	"ProductName", "Category", "LotNumber", "RefNumber", "ExpiryDate",
		"NoExpiry", "CountBy", "Quantity", "QuantityUnit", "StockLevel",
		"ParMode", "ParQuantity", "ParUnit", "ParLevel", "Location",
		"Received By", "Supplier", "CLIAA"
  FROM mobile_seed
 WHERE NOT EXISTS (
	SELECT 1 FROM public."Primary_inventory" WHERE "Category" = 'Mobile'
 );

-- 3. Report what the database now holds. -------------------------------------
-- A notice, not an assertion: once staff add and deplete stock these counts
-- legitimately drift, and a hard check would make the migration un-rerunnable.
DO $$
DECLARE
	r record;
BEGIN
	FOR r IN
		SELECT "Category", count(*) AS n
		  FROM public."Primary_inventory"
		 GROUP BY 1 ORDER BY 1
	LOOP
		RAISE NOTICE 'Primary_inventory: % = % rows', r."Category", r.n;
	END LOOP;
END
$$;

COMMIT;
