import ExcelJS from "exceljs";
import nodemailer from "nodemailer";
import { inventoryModel } from "../models/inventoryModel";

export interface ReportResult {
	flaggedCount: number;
	uncomparableCount: number;
	emailed: boolean;
}

export interface InventoryRow {
	ProductName?: string;
	Category?: string;
	LotNumber?: string | null;
	RefNumber?: string | null;
	ExpiryDate?: Date | string | null;
	NoExpiry?: boolean;
	CountBy?: string;
	Quantity?: number | string | null;
	QuantityUnit?: string | null;
	StockLevel?: string | null;
	ParMode?: string;
	ParQuantity?: number | string | null;
	ParUnit?: string | null;
	ParLevel?: string | null;
	Location?: string;
	Supplier?: string;
	CLIAA?: boolean;
	flaggedExpiry?: boolean;
	flaggedStock?: boolean;
}

/** "47 individual", "2 boxes", or "high" — whichever way the item is tracked. */
export function formatStock(row: InventoryRow): string {
	if (row.CountBy === "level") {
		return row.StockLevel ? capitalise(row.StockLevel) : "Not recorded";
	}
	if (row.Quantity === null || row.Quantity === undefined) return "";
	return `${Number(row.Quantity)} ${pluralise(Number(row.Quantity), row.QuantityUnit)}`.trim();
}

/** The restock trigger: "10 individual", "Low", or "No reorder". */
export function formatPar(row: InventoryRow): string {
	if (row.ParMode === "level") return row.ParLevel ? capitalise(row.ParLevel) : "";
	if (row.ParMode === "count" && row.ParQuantity !== null && row.ParQuantity !== undefined) {
		return `${Number(row.ParQuantity)} ${pluralise(Number(row.ParQuantity), row.ParUnit)}`.trim();
	}
	return "No reorder";
}

export function formatExpiry(row: InventoryRow): string {
	if (row.NoExpiry) return "Does not expire";
	if (!row.ExpiryDate) return "Unknown";
	return new Date(row.ExpiryDate).toLocaleDateString();
}

function capitalise(s: string): string {
	return s.charAt(0).toUpperCase() + s.slice(1);
}

const PLURALS: Record<string, string> = {
	box: "boxes",
	pack: "packs",
	sleeve: "sleeves",
};

function pluralise(n: number, unit?: string | null): string {
	if (!unit) return "";
	// "individual" is used adjectivally ("47 individual"), so it never inflects.
	if (n === 1 || unit === "individual") return unit;
	return PLURALS[unit] ?? unit + "s";
}

/** Why this row was flagged, so the recipient does not have to work it out. */
function reasonFor(row: InventoryRow): string {
	const reasons: string[] = [];
	if (row.flaggedExpiry) reasons.push("Expiring within 7 days");
	if (row.flaggedStock) reasons.push("At or below par");
	return reasons.join("; ");
}

/**
 * Runs the inventory alert report: finds flagged items, and if any exist,
 * generates the Excel workbook and emails it. Shared by the scheduled job
 * (jobs/runReport.ts) and the manual trigger endpoint so both behave
 * identically. Returns a summary of what happened.
 */
export async function runInventoryReport(): Promise<ReportResult> {
	console.log("[Report] Running inventory alert check...");

	const flaggedItems = await inventoryModel.findFlaggedItems();
	const uncomparable = await inventoryModel.findUncomparableItems();

	if (flaggedItems.length === 0) {
		console.log("[Report] No flagged items found. No email sent.");
		return {
			flaggedCount: 0,
			uncomparableCount: uncomparable.length,
			emailed: false,
		};
	}

	console.log(
		`[Report] Found ${flaggedItems.length} flagged item(s). Generating report...`,
	);
	const buffer = await generateExcel(flaggedItems, uncomparable);
	await sendReportEmail(buffer, flaggedItems.length);
	console.log("[Report] Report emailed successfully.");

	return {
		flaggedCount: flaggedItems.length,
		uncomparableCount: uncomparable.length,
		emailed: true,
	};
}

const COLUMNS: Array<{ header: string; key: string; width: number }> = [
	{ header: "Category", key: "Category", width: 20 },
	{ header: "Product Name", key: "ProductName", width: 34 },
	{ header: "Lot #", key: "LotNumber", width: 16 },
	{ header: "Ref #", key: "RefNumber", width: 14 },
	{ header: "Expiry", key: "ExpiryDate", width: 15 },
	{ header: "In Stock", key: "Stock", width: 16 },
	{ header: "Par Level", key: "Par", width: 14 },
	{ header: "Location", key: "Location", width: 16 },
	{ header: "Supplier", key: "Supplier", width: 16 },
	{ header: "Reason", key: "Reason", width: 30 },
];

function rowFor(item: InventoryRow, withReason: boolean) {
	return {
		Category: item.Category ?? "",
		ProductName: item.ProductName ?? "",
		LotNumber: item.LotNumber ?? "—",
		RefNumber: item.RefNumber ?? "—",
		ExpiryDate: formatExpiry(item),
		Stock: formatStock(item),
		Par: formatPar(item),
		Location: item.Location ?? "",
		Supplier: item.Supplier ?? "",
		Reason: withReason ? reasonFor(item) : "Stock unit differs from par unit",
	};
}

function styleHeader(sheet: ExcelJS.Worksheet) {
	const headerRow = sheet.getRow(1);
	headerRow.eachCell((cell) => {
		cell.fill = {
			type: "pattern",
			pattern: "solid",
			fgColor: { argb: "FF522D80" },
		};
		cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
		cell.alignment = { vertical: "middle", horizontal: "center" };
		cell.border = { bottom: { style: "thin", color: { argb: "FF522D80" } } };
	});
	headerRow.height = 20;
}

function addRows(
	sheet: ExcelJS.Worksheet,
	items: InventoryRow[],
	withReason: boolean,
) {
	items.forEach((item, index) => {
		const row = sheet.addRow(rowFor(item, withReason));
		if (index % 2 === 1) {
			row.eachCell((cell) => {
				cell.fill = {
					type: "pattern",
					pattern: "solid",
					fgColor: { argb: "FFF3EEF9" },
				};
			});
		}
	});
	sheet.autoFilter = {
		from: { row: 1, column: 1 },
		to: { row: 1, column: COLUMNS.length },
	};
	sheet.views = [{ state: "frozen", ySplit: 1 }];
}

export async function generateExcel(
	items: InventoryRow[],
	uncomparable: InventoryRow[] = [],
): Promise<ExcelJS.Buffer> {
	const workbook = new ExcelJS.Workbook();

	const sheet = workbook.addWorksheet("Inventory Alerts");
	sheet.columns = COLUMNS;
	styleHeader(sheet);
	addRows(sheet, items, true);

	// Items whose stock unit differs from their par unit cannot be compared
	// numerically, so they are excluded from the alert query. Listed here so the
	// mismatch is visible rather than silently suppressing an alert.
	if (uncomparable.length > 0) {
		const review = workbook.addWorksheet("Needs Unit Review");
		review.columns = COLUMNS;
		styleHeader(review);
		addRows(review, uncomparable, false);
	}

	return workbook.xlsx.writeBuffer();
}

export async function sendReportEmail(
	buffer: ExcelJS.Buffer,
	flaggedCount: number,
): Promise<void> {
	const transporter = nodemailer.createTransport({
		host: "smtp.gmail.com",
		port: 587,
		secure: false,
		auth: {
			user: process.env.GMAIL_USER,
			pass: process.env.GMAIL_APP_PASSWORD,
		},
	});

	const today = new Date().toLocaleDateString();

	await transporter.sendMail({
		from: `"Inventory System" <${process.env.GMAIL_USER}>`,
		to: process.env.REPORT_RECIPIENT,
		subject: `Inventory Alert Report — ${today}`,
		text:
			`Please find attached the daily inventory alert report.\n\n` +
			`${flaggedCount} item(s) are expiring within 7 days or have fallen to ` +
			`or below their par level.\n\n` +
			`Items tracked by stock level (high/medium/low) are flagged when they ` +
			`reach their par level. Items marked "no reorder" are never flagged on ` +
			`stock, only on expiry.`,
		attachments: [
			{
				filename: `inventory-alert-${today.replace(/\//g, "-")}.xlsx`,
				content: Buffer.from(buffer as ArrayBuffer),
				contentType:
					"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
			},
		],
	});
}
