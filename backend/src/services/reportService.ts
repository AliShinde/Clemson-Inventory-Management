import ExcelJS from "exceljs";
import nodemailer from "nodemailer";
import { inventoryModel } from "../models/inventoryModel";

export interface ReportResult {
	flaggedCount: number;
	emailed: boolean;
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

	if (flaggedItems.length === 0) {
		console.log("[Report] No flagged items found. No email sent.");
		return { flaggedCount: 0, emailed: false };
	}

	console.log(
		`[Report] Found ${flaggedItems.length} flagged item(s). Generating report...`,
	);
	const buffer = await generateExcel(flaggedItems);
	await sendReportEmail(buffer);
	console.log("[Report] Report emailed successfully.");

	return { flaggedCount: flaggedItems.length, emailed: true };
}

interface InventoryRow {
	ItemNumber?: string;
	LotNumber?: string;
	ProductName?: string;
	ExpiryDate?: Date;
	Quantity?: number;
	Threshold?: number;
	Location?: string;
	CLIAA?: boolean;
	Category?: string;
	StorageType?: string;
}

export async function generateExcel(
	items: InventoryRow[],
): Promise<ExcelJS.Buffer> {
	const workbook = new ExcelJS.Workbook();
	const sheet = workbook.addWorksheet("Inventory Alerts");

	sheet.columns = [
		{ header: "Item #", key: "ItemNumber", width: 14 },
		{ header: "Lot #", key: "LotNumber", width: 16 },
		{ header: "Product Name", key: "ProductName", width: 28 },
		{ header: "Expiry Date", key: "ExpiryDate", width: 14 },
		{ header: "Quantity", key: "Quantity", width: 10 },
		{ header: "Storage Type", key: "StorageType", width: 14 },
		{ header: "Threshold", key: "Threshold", width: 10 },
		{ header: "Location", key: "Location", width: 16 },
		{ header: "Category", key: "Category", width: 12 },
		{ header: "CLIA Certified", key: "CLIAA", width: 14 },
	];

	// Style header row
	const headerRow = sheet.getRow(1);
	headerRow.eachCell((cell) => {
		cell.fill = {
			type: "pattern",
			pattern: "solid",
			fgColor: { argb: "FF522D80" },
		};
		cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
		cell.alignment = { vertical: "middle", horizontal: "center" };
		cell.border = {
			bottom: { style: "thin", color: { argb: "FF522D80" } },
		};
	});
	headerRow.height = 20;

	// Add data rows with alternating shading
	items.forEach((item, index) => {
		const row = sheet.addRow({
			ItemNumber: item.ItemNumber ?? "",
			LotNumber: item.LotNumber ?? "",
			ProductName: item.ProductName ?? "",
			ExpiryDate: item.ExpiryDate
				? new Date(item.ExpiryDate).toLocaleDateString()
				: "",
			Quantity: item.Quantity ?? 0,
			StorageType: item.StorageType ?? "",
			Threshold: item.Threshold ?? 0,
			Location: item.Location ?? "",
			Category: item.Category ?? "",
			CLIAA: item.CLIAA ? "Yes" : "No",
		});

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

	return workbook.xlsx.writeBuffer();
}

export async function sendReportEmail(buffer: ExcelJS.Buffer): Promise<void> {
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
		text: "Please find attached the daily inventory alert report. Items listed are expiring within 7 days or have quantity below their threshold.",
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
