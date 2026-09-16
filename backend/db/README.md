# Database

## Files

| Path | Role |
|---|---|
| `schema.sql` | **Authoritative schema.** Edit this when the shape of the data changes. |
| `import/xlsx-to-sql.js` | Converts both inventory spreadsheets into seed SQL. |
| `import/seed-inventory.sql` | Generated seed rows. Do not edit by hand. |
| `init/dump.sql` | Generated: `schema.sql` + seed. What Docker runs on a fresh volume. |
| `migrations/` | Hand-written migrations for databases that already hold real data. |
| `backups/` | `pg_dump` snapshots taken before destructive changes. |

Regenerate the two generated files after editing `schema.sql` or either
spreadsheet:

```bash
cd backend && node db/import/xlsx-to-sql.js
```

`init/dump.sql` is **not committed** — `.gitignore` keeps database dumps out of
the repo so a snapshot of live clinic data can never be pushed by accident. It
is fully reproducible from files that *are* committed (`schema.sql` plus the
spreadsheets), so on a fresh clone run the command above **before** the first
`docker compose up -d`, or Postgres will initialise an empty database.

## The two spreadsheets

The clinic keeps two physical inventories, one workbook each. They share a
layout, so one parser reads both; the `SOURCES` table at the top of
`import/xlsx-to-sql.js` lists them:

| Workbook | Worksheet | Seeded `Category` | Rows |
|---|---|---|---|
| `Categorized Inventory.xlsx` | `Inventory` | `Clinic` | 109 |
| `Categorized Mobile Clinic Inventory.xlsx` | `Sheet1` | `Mobile` | 46 |

Adding a third inventory means adding a row to `SOURCES` and a matching entry
to `CATEGORIES` in `backend/src/services/inventoryService.ts` *and*
`src/inventory.tsx` — nothing else, as long as the new sheet follows the same
two-block, banner-row layout.

Both sheets group their items medically under banner rows (Needles/Syringes,
Sutures, Cleaning/PPE, …). That grouping is **not** imported: the banners are
detected only so the parser can skip them. `Category` records the inventory,
not the kind of supply.

The importer prints a warning for any quantity or par-level cell it could not
interpret, so sheet edits that break a convention surface at import time
instead of silently landing as NULL.

## The one thing to know

`init/dump.sql` **only runs when the Postgres volume is created for the first
time.** Docker skips `docker-entrypoint-initdb.d` entirely if `pgdata` already
contains a database. Editing `dump.sql` and running `docker compose up -d` on a
machine that has already started the stack does nothing.

That gives two distinct workflows.

### A new machine, or a database holding nothing worth keeping

```bash
docker compose down -v          # destroys the pgdata volume
docker compose up -d --build    # re-initialises from init/dump.sql
```

### A database holding real data

**Never `down -v`.** Write a migration in `migrations/`, apply it, then
regenerate `dump.sql` so new deployments match:

```bash
# 1. back up first
docker compose exec -T db pg_dump -U postgres -d postgres \
  --no-owner --no-privileges > db/backups/pre-change-$(date +%Y%m%d).sql

# 2. apply the migration
docker compose exec -T db psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -f - < backend/db/migrations/<your-migration>.sql

# 3. refresh the deployable snapshot
docker compose exec -T db pg_dump -U postgres -d postgres \
  --no-owner --no-privileges > backend/db/init/dump.sql
```

Run `pg_dump` **inside** the `db` container as shown. The host may have a newer
client than the `postgres:16` server, and a version mismatch emits `\restrict`
and `transaction_timeout` directives that the server cannot parse — which is
why an earlier dump in this repo had to be patched by hand.

`migrations/2026-09-16-clinic-mobile.sql` is the worked example of that path:
it reclassified the original import as `Clinic` and inserted the mobile
inventory as `Mobile`. Note the two habits it follows — every statement is
guarded so a second run is a no-op, and its seed rows are copied verbatim out
of `import/seed-inventory.sql` so the migration and a fresh install cannot
drift apart.

**Rehearse before applying.** Restore the backup you just took into a scratch
database in the same container and run the migration there first — twice, to
prove the guards hold — then diff it against a fresh `init/dump.sql` loaded the
same way. Rows that differ should be exactly the stock movements staff have
made since the last import:

```bash
docker compose exec -T db psql -U postgres -d postgres -c 'CREATE DATABASE rehearsal;'
docker compose exec -T db psql -U postgres -d rehearsal -q -v ON_ERROR_STOP=1 \
  -f - < backend/db/backups/<your-backup>.sql
docker compose exec -T db psql -U postgres -d rehearsal -v ON_ERROR_STOP=1 \
  -f - < backend/db/migrations/<your-migration>.sql
# ...check, run it a second time, then:
docker compose exec -T db psql -U postgres -d postgres -c 'DROP DATABASE rehearsal;'
```

## After any schema change

`app` and `report` are built from the same image, so restarting is not enough:

```bash
docker compose up -d --build
docker compose run --rm report   # confirm the 08:00 scheduled task still works
```

The report runs detached from Task Scheduler, so a stale image fails silently —
the alert emails simply stop. Always run it manually once after a schema change.

## Schema notes

Rows are keyed on a surrogate `uuid`. The natural key `(LotNumber, ExpiryDate)`
cannot be used: in the real inventory it collides on 40 of 155 rows, because
the source sheets use `12345` as a placeholder lot, leave some lots blank, and
genuinely stock the same lot in two forms — and now also because both clinics
carry the same lot of the same item.

Quantity is tracked one of two ways, discriminated by `CountBy`:

- `CountBy <> 'level'` — `Quantity` + `QuantityUnit` hold a real count.
- `CountBy = 'level'` — `StockLevel` holds `high`/`medium`/`low`, for items the
  clinic deliberately eyeballs rather than counts.

`QuantityUnit` is separate from `CountBy` because some items are counted
individually but stocked as unopened boxes ("3 boxes" of needles). Restock
thresholds mirror this via `ParMode` (`count` / `level` / `none`, where `none`
is the sheet's "no reorder").

The two tracks are mutually exclusive (`inv_count_mode_check`), so the importer
resolves sheet rows that claim both: where `Count By` says a counted unit but
the quantity cell reads `high`/`medium`/`low`, the level wins and the row is
stored as a level item. A quantity of `empty` is stored as a count of `0`.

`NoExpiry = true` means the item genuinely does not expire (the sheet's
`2099-01-01` sentinel). A NULL `ExpiryDate` with `NoExpiry = false` means the
expiry is simply unknown — the two are deliberately distinguishable.

`Category` is `Clinic` or `Mobile` — which of the two inventories the item
belongs to, not what kind of supply it is. That is what keeps the ~14 items
stocked in both — Cavi Wipes, Drapes, Capes, Transfer Pipettes, Pediatric Urine
Collector, Large Cotton Balls, Surgical Lubricant — as two distinct rows rather
than one ambiguous one.

`Location` and `Received By` are both absent from the source spreadsheets.
Imported rows carry the sentinels `Unassigned` and `Imported`, shown greyed out
in the UI; the create form requires real values, so coverage improves over
time. `Location` is the physical spot the item lives in (shelf, cabinet), which
only staff can supply.
