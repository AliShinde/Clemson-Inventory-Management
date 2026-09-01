# Database

## Files

| Path | Role |
|---|---|
| `schema.sql` | **Authoritative schema.** Edit this when the shape of the data changes. |
| `import/xlsx-to-sql.js` | Converts `Categorized Inventory.xlsx` into seed SQL. |
| `import/seed-inventory.sql` | Generated seed rows. Do not edit by hand. |
| `init/dump.sql` | Generated: `schema.sql` + seed. What Docker runs on a fresh volume. |
| `migrations/` | Hand-written migrations for databases that already hold real data. |
| `backups/` | `pg_dump` snapshots taken before destructive changes. |

Regenerate the two generated files after editing `schema.sql` or the spreadsheet:

```bash
cd backend && node db/import/xlsx-to-sql.js
```

`init/dump.sql` is **not committed** — `.gitignore` keeps database dumps out of
the repo so a snapshot of live clinic data can never be pushed by accident. It
is fully reproducible from files that *are* committed (`schema.sql` plus the
spreadsheet), so on a fresh clone run the command above **before** the first
`docker compose up -d`, or Postgres will initialise an empty database.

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
cannot be used: in the real inventory it collides on 14 of 109 rows, because
the source sheet uses `12345` as a placeholder lot, leaves some lots blank, and
genuinely stocks the same lot in two forms.

Quantity is tracked one of two ways, discriminated by `CountBy`:

- `CountBy <> 'level'` — `Quantity` + `QuantityUnit` hold a real count.
- `CountBy = 'level'` — `StockLevel` holds `high`/`medium`/`low`, for items the
  clinic deliberately eyeballs rather than counts.

`QuantityUnit` is separate from `CountBy` because some items are counted
individually but stocked as unopened boxes ("3 boxes" of needles). Restock
thresholds mirror this via `ParMode` (`count` / `level` / `none`, where `none`
is the sheet's "no reorder").

`NoExpiry = true` means the item genuinely does not expire (the sheet's
`2099-01-01` sentinel). A NULL `ExpiryDate` with `NoExpiry = false` means the
expiry is simply unknown — the two are deliberately distinguishable.

`Location` and `Received By` are absent from the source spreadsheet. Imported
rows carry the sentinels `Unassigned` and `Imported`, shown greyed out in the
UI; the create form requires real values, so coverage improves over time.
