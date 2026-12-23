# Clemson Rural Health Inventory

A supply tracker for a rural health clinic and its mobile clinic. It replaced the Excel workbooks staff used to track 155 items. A stock count that took **4 hours in Excel now takes 15 minutes**.

![Inventory table with demo data](docs/screenshots/inventory.png)

*Screenshots use made-up items.*

## The problem

The clinic kept two Excel files, one for the building and one for the mobile clinic. The files couldn't warn anyone when an item ran low or was about to expire, and a stock count took 4 hours.

I pitched a replacement, built it as the only developer, and changed it based on feedback from the clinic's staff.

## What it does

- **One table for both clinics.** Filter by clinic, and search by product, lot, or reference number.
- **Check stock out.** Staff review the quantities before confirming. The app refuses to check out more than is in stock.
- **Track by count or by level.** Some items are counted. Others, like cotton balls, are marked high, medium, or low.
- **Daily alert email.** At 8:00 each morning, staff get an Excel report of items that expire within 7 days or have reached their reorder point. If nothing needs attention, no email is sent.
- **History.** When an item is fully checked out, it moves to a history page with the date.

![Form for adding a new item](docs/screenshots/create.png)

## How it works

```mermaid
flowchart LR
    X[Clinic Excel files] -->|one-time import| D[(PostgreSQL)]
    U[Staff browser<br/>React + Material UI] <-->|REST API| S[Express server<br/>TypeScript]
    S <--> D
    T[Windows Task Scheduler<br/>8:00 daily] --> R[Report job]
    D --> R
    R -->|Excel attachment| E[Email to staff]
```

| Part | Built with |
|---|---|
| Front end | React 19, TypeScript, Material UI, MUI Data Grid |
| Back end | Node.js, Express, TypeScript |
| Database | PostgreSQL 16 |
| Reports | ExcelJS, Nodemailer |
| Deployment | Docker Compose, or a Windows service with PowerShell scripts |

## Problems worth reading about

**The first database key broke on real data.** I first identified each item by lot number and expiry date. In the clinic's own file, 14 of 109 rows collided. With the mobile clinic added, it was 40 of 155. Some rows had a placeholder lot number, some had none, and both clinics stock the same lots. I moved to UUID keys.

**An item is counted or estimated, never both.** Database `CHECK` constraints enforce this, so a bug in the app can't save an item with both a count and a level.

**Mismatched units would have caused false alerts.** Some items are stocked in boxes but reordered by the piece. Comparing "3 boxes" to "10 pieces" is meaningless, so the report lists those items on a separate sheet for staff to fix.

## Run it

You need Node.js 22 and Docker.

```bash
git clone https://github.com/AliShinde/Clemson-Inventory-Management.git
cd Clemson-Inventory-Management

# 1. Settings: change DB_PASSWORD, and add Gmail details if you want the email report
cp .env.example .env

# 2. Build the starting database from the Excel files
cd backend
npm ci
node db/import/xlsx-to-sql.js
cd ..

# 3. Start the app
docker compose up -d --build
```

Open http://localhost:5000.

Do step 2 before step 3. Docker loads the starting data only the first time the database is created.

To send the alert report now instead of waiting for the schedule:

```bash
docker compose run --rm report
```

<details>
<summary>Run it without Docker</summary>

You need PostgreSQL 16 running locally. Use a new, empty database, because loading `dump.sql` drops and recreates the tables.

```bash
createdb -U postgres inventory
cp backend/.env.example backend/.env    # set DB_NAME=inventory and your password

cd backend
npm ci
node db/import/xlsx-to-sql.js
psql -U postgres -d inventory -f db/init/dump.sql
cd ..

npm ci
npm run build

cd backend
npm start
```

</details>

To schedule the daily report on Windows, run `deploy/register-report-task-docker.ps1` as an administrator. Backups, migrations, and schema notes are in [backend/db/README.md](backend/db/README.md).

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/inventoryDisplay` | List all items |
| GET | `/api/inventoryOptions` | Allowed values for the form dropdowns |
| POST | `/api/inventoryCreate` | Add an item |
| PATCH | `/api/inventoryUpdate` | Check out counted items |
| PATCH | `/api/inventoryStockLevel` | Set an item to high, medium, or low |
| DELETE | `/api/inventoryDelete` | Delete items without saving them to history |
| GET | `/api/historyDisplay` | List used-up items |
| POST | `/api/runReport` | Run the alert report now |

## Known limits and next steps

- **Checkout is not safe for two people at once.** It reads the quantity and then writes it back without a transaction, so two checkouts of the same item at the same moment could lose one. This should be fixed first.
- **There is no login.** The app is meant for a trusted clinic computer or network, not the public internet.
- **There are no automated tests yet.** The checkout and alert rules need them most.

## How it was built

I worked with the clinic staff, designed the database, and directed Claude Code on much of the React and Node code.

Built by [Aliraza Shinde](https://alishinde.github.io/aliraza_portfolio/).
