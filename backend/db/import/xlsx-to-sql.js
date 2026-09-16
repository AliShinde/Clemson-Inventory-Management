/**
 * Converts the clinic inventory spreadsheets into the seed SQL used by
 * backend/db/init/dump.sql.
 *
 *   cd backend && node db/import/xlsx-to-sql.js
 *
 * Writes db/import/seed-inventory.sql (INSERT statements only — the schema
 * lives in db/init/dump.sql, which embeds this file's output).
 *
 * ---------------------------------------------------------------------------
 * There are two physical inventories, one workbook each (see SOURCES below).
 * They share a layout, so one parser handles both; the workbook a row came
 * from is recorded in "Category" ('Clinic' / 'Mobile'), which is what keeps
 * the ~14 items stocked in both (Cavi Wipes, Drapes, Capes, Transfer
 * Pipettes…) apart. "Location" is a physical spot staff fill in later, so
 * imported rows carry the 'Unassigned' sentinel.
 *
 * Each sheet is a visual grid, not a table: two side-by-side column blocks
 * (A-H and J-Q), each holding stacked sections. Every section starts with a
 * banner row (a heading repeated across all 8 columns) followed by a repeated
 * header row; both are skipped. The sheets group items medically under those
 * banners, but that grouping is not imported — Category records the inventory,
 * not the kind of supply.
 *
 * Conventions decoded from the sheets (row 1 documents the colour coding:
 * "This color means that this identification does not exist, therefore common
 * code entered"):
 *   - Lot/Ref of "12345"  -> placeholder, stored as NULL
 *   - Expiry of 2099-01-01 -> item does not expire, stored as NoExpiry = true
 *   - Blank expiry         -> genuinely unknown, stored as NULL / NoExpiry false
 *   - "Count By" = level   -> tracked by eyeball (high/medium/low), not counted
 *   - "Par Level" = no reorder -> never flag this item for restock
 *   - Quantity "empty"     -> counted, and the count is zero
 * The mobile sheet also has rows whose "Count By" says individual but whose
 * Quantity is high/medium/low. The quantity column is the honest one there, so
 * those rows are re-tracked as level items — the schema's inv_count_mode_check
 * forbids carrying a count and a level at once.
 */

const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");

const ROOT = path.join(__dirname, "..", "..", "..");
const OUT = path.join(__dirname, "seed-inventory.sql");
const SCHEMA = path.join(__dirname, "..", "schema.sql");
const DUMP = path.join(__dirname, "..", "init", "dump.sql");

// The workbooks, and the Category each one's rows are stamped with.
const SOURCES = [
	{
		file: "Categorized Inventory.xlsx",
		sheet: "Inventory",
		category: "Clinic",
	},
	{
		file: "Categorized Mobile Clinic Inventory.xlsx",
		sheet: "Sheet1",
		category: "Mobile",
	},
];

const PLACEHOLDER_ID = "12345"; // "identification does not exist" filler
const NO_EXPIRY_SENTINEL = "2099-01-01";

// Rows where one cell holds two physical lots. Each becomes two rows. Keyed on
// "<category>|<item name>" so a same-named row in the other workbook is safe.
const MULTI_LOT_SPLITS = {
	"Clinic|ONE STEP- HCG 25/box": [
		{ lot: "0001133709", exp: "2027-05-25" },
		{ lot: "0001162075", exp: "2027-08-13" },
	],
	"Clinic|SIEMENS MULTISTIX 100/bottle… 2 in stock": [
		{ lot: "503041", exp: "2026-09-30", name: "SIEMENS MULTISTIX 100/bottle" },
		{ lot: "506041", exp: "2026-12-31", name: "SIEMENS MULTISTIX 100/bottle" },
	],
};

const norm = (v) => {
	if (v === null || v === undefined) return "";
	if (typeof v === "object") {
		if (v.richText) return v.richText.map((t) => t.text).join("").trim();
		if (v instanceof Date) return v.toISOString().slice(0, 10);
		if (v.text) return String(v.text).trim();
		if (v.result !== undefined) return String(v.result).trim();
		return JSON.stringify(v);
	}
	return String(v).trim();
};

const sq = (v) =>
	v === null || v === undefined || v === ""
		? "NULL"
		: "'" + String(v).replace(/'/g, "''") + "'";
const num = (v) => (v === null || v === undefined || v === "" ? "NULL" : String(v));
const bool = (v) => (v ? "true" : "false");

// "2 boxes" -> { value: 2, unit: "box" };  "47" -> { value: 47, unit: null }
const parseQty = (raw) => {
	const m = /^([\d.]+)\s*(box|boxes|pack|packs|sleeve|sleeves)$/i.exec(raw);
	if (m) return { value: Number(m[1]), unit: m[2].toLowerCase().replace(/e?s$/, "") };
	if (/^[\d.]+$/.test(raw)) return { value: Number(raw), unit: null };
	return null;
};

const isLevel = (raw) => /^(high|medium|low)$/i.test(raw);
const isEmptyWord = (raw) => /^empty$/i.test(raw);

function readItems(ws, category) {
	const items = [];
	for (const c0 of [1, 10]) {
		for (let r = 3; r <= ws.rowCount; r++) {
			const cells = [];
			for (let c = c0; c < c0 + 8; c++) cells.push(norm(ws.getRow(r).getCell(c).value));
			const name = cells[0];
			if (!name) continue;
			// Banner row: one heading repeated across the whole block. Only the
			// sheet's own medical grouping, which the DB does not store.
			if (cells.every((x) => x === name)) continue;
			if (name === "Item Name" && cells[1] === "Lot Number") continue; // header
			items.push({
				category,
				row: r,
				name,
				lot: cells[1],
				exp: cells[2],
				qty: cells[3],
				countBy: cells[4].toLowerCase().replace(/e?s$/, "") || "individual",
				ref: cells[5],
				par: cells[6],
				supplier: cells[7],
			});
		}
	}
	return items;
}

function toRow(item, warn, override = {}) {
	const lot = override.lot !== undefined ? override.lot : item.lot;
	const expRaw = override.exp !== undefined ? override.exp : item.exp;

	// --- expiry -------------------------------------------------------------
	const noExpiry = expRaw === NO_EXPIRY_SENTINEL;
	const expiry = noExpiry || !/^\d{4}-\d{2}-\d{2}$/.test(expRaw) ? null : expRaw;

	// --- quantity: numeric+unit, or an ordinal level -----------------------
	// A level word in the quantity column overrides "Count By": the mobile
	// sheet has counted-looking rows the clinic actually eyeballs.
	let countBy = item.countBy;
	if (countBy !== "level" && isLevel(item.qty)) countBy = "level";

	let quantity = null;
	let quantityUnit = null;
	let stockLevel = null;
	if (countBy === "level") {
		if (isLevel(item.qty)) stockLevel = item.qty.toLowerCase();
		else if (item.qty) warn(item, `quantity ${JSON.stringify(item.qty)} is not a stock level`);
	} else if (isEmptyWord(item.qty)) {
		quantity = 0;
		quantityUnit = countBy;
	} else {
		const q = parseQty(item.qty);
		if (q) {
			quantity = q.value;
			quantityUnit = q.unit || countBy;
		} else if (item.qty) {
			warn(item, `quantity ${JSON.stringify(item.qty)} could not be read as a count`);
		}
	}

	// --- par level: count / level / none ------------------------------------
	let parMode = "none";
	let parQuantity = null;
	let parUnit = null;
	let parLevel = null;
	if (/no reorder/i.test(item.par)) {
		parMode = "none";
	} else if (isLevel(item.par)) {
		parMode = "level";
		parLevel = item.par.toLowerCase();
	} else {
		const p = parseQty(item.par);
		if (p) {
			parMode = "count";
			parQuantity = p.value;
			parUnit = p.unit || (countBy === "level" ? null : countBy);
		} else if (item.par) {
			// e.g. the literal word "level" with no level given: no threshold.
			warn(
				item,
				`par level ${JSON.stringify(item.par)} not understood — no reorder threshold set`,
			);
		}
	}

	return {
		ProductName: override.name || item.name,
		Category: item.category,
		LotNumber: lot === PLACEHOLDER_ID ? null : lot || null,
		RefNumber: item.ref === PLACEHOLDER_ID ? null : item.ref || null,
		ExpiryDate: expiry,
		NoExpiry: noExpiry,
		CountBy: countBy,
		Quantity: quantity,
		QuantityUnit: quantityUnit,
		StockLevel: stockLevel,
		ParMode: parMode,
		ParQuantity: parQuantity,
		ParUnit: parUnit,
		ParLevel: parLevel,
		Supplier: item.supplier || "Unknown",
	};
}

(async () => {
	const warnings = [];
	const warn = (item, message) =>
		warnings.push(`${item.category} row ${item.row} — ${item.name}: ${message}`);

	const raw = [];
	for (const source of SOURCES) {
		const wb = new ExcelJS.Workbook();
		await wb.xlsx.readFile(path.join(ROOT, source.file));
		const ws = wb.getWorksheet(source.sheet);
		if (!ws) throw new Error(`${source.file}: no worksheet named "${source.sheet}"`);
		raw.push(...readItems(ws, source.category));
	}

	const rows = [];
	for (const item of raw) {
		const split = MULTI_LOT_SPLITS[`${item.category}|${item.name}`];
		if (split) split.forEach((o) => rows.push(toRow(item, warn, o)));
		else rows.push(toRow(item, warn));
	}

	const COLS = [
		"ProductName", "Category", "LotNumber", "RefNumber", "ExpiryDate",
		"NoExpiry", "CountBy", "Quantity", "QuantityUnit", "StockLevel",
		"ParMode", "ParQuantity", "ParUnit", "ParLevel", "Location",
		"Received By", "Supplier", "CLIAA",
	];

	const values = rows.map((r) =>
		"\t(" +
		[
			sq(r.ProductName), sq(r.Category), sq(r.LotNumber), sq(r.RefNumber),
			r.ExpiryDate ? sq(r.ExpiryDate) : "NULL",
			bool(r.NoExpiry), sq(r.CountBy), num(r.Quantity), sq(r.QuantityUnit),
			sq(r.StockLevel), sq(r.ParMode), num(r.ParQuantity), sq(r.ParUnit),
			sq(r.ParLevel),
			"'Unassigned'", "'Imported'", // Location / Received By sentinels
			sq(r.Supplier), "false",      // CLIAA not tracked in the source sheets
		].join(", ") + ")",
	);

	const byCategory = SOURCES.map(
		(s) => `${s.category}=${rows.filter((r) => r.Category === s.category).length}`,
	).join(", ");

	const sql =
		"--\n-- Seed data: generated from\n" +
		SOURCES.map((s) => `--   "${s.file}"\n`).join("") +
		"-- by backend/db/import/xlsx-to-sql.js — DO NOT EDIT BY HAND.\n" +
		`-- ${rows.length} items (${byCategory}).\n--\n\n` +
		'INSERT INTO public."Primary_inventory"\n\t("' + COLS.join('", "') + '")\nVALUES\n' +
		values.join(",\n") + ";\n";

	fs.writeFileSync(OUT, sql, "utf8");

	// Assemble db/init/dump.sql = schema + seed, so the file Docker runs on a
	// fresh volume can never drift from schema.sql.
	const schema = fs.readFileSync(SCHEMA, "utf8");
	fs.writeFileSync(
		DUMP,
		"--\n-- Clemson Inventory — Docker init script (GENERATED, DO NOT EDIT).\n" +
			"-- Built from db/schema.sql + db/import/seed-inventory.sql by\n" +
			"-- db/import/xlsx-to-sql.js. Runs only when the pgdata volume is\n" +
			"-- first created; editing it has no effect on an existing volume.\n--\n\n" +
			schema +
			"\n" +
			sql,
		"utf8",
	);
	console.log(`Wrote ${DUMP}`);

	// --- summary ------------------------------------------------------------
	const by = (fn) => {
		const m = new Map();
		rows.forEach((r) => m.set(fn(r), (m.get(fn(r)) || 0) + 1));
		return [...m.entries()].sort((a, b) => b[1] - a[1]);
	};
	console.log(`Wrote ${OUT}`);
	console.log(`  rows:            ${rows.length} (from ${raw.length} sheet rows)`);
	console.log(`  categories:      ${by((r) => r.Category).map(([k, v]) => `${k}=${v}`).join(", ")}`);
	console.log(`  count modes:     ${by((r) => r.CountBy).map(([k, v]) => `${k}=${v}`).join(", ")}`);
	console.log(`  par modes:       ${by((r) => r.ParMode).map(([k, v]) => `${k}=${v}`).join(", ")}`);
	console.log(`  no-expiry items: ${rows.filter((r) => r.NoExpiry).length}`);
	console.log(`  null expiry:     ${rows.filter((r) => !r.ExpiryDate && !r.NoExpiry).length}`);
	console.log(`  null lot:        ${rows.filter((r) => !r.LotNumber).length}`);
	console.log(`  null ref:        ${rows.filter((r) => !r.RefNumber).length}`);
	console.log(`  unknown level:   ${rows.filter((r) => r.CountBy === "level" && !r.StockLevel).length}`);
	if (warnings.length) {
		console.log(`\n  ${warnings.length} cell(s) the sheets left ambiguous:`);
		warnings.forEach((w) => console.log(`    - ${w}`));
	}
})();
