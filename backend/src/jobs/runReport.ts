import "dotenv/config";
import { inventoryModel } from "../models/inventoryModel";
import { generateExcel, sendReportEmail } from "../services/reportService";

async function runReport(): Promise<void> {
	console.log("[Report] Running inventory alert check...");

	const flaggedItems = await inventoryModel.findFlaggedItems();

	if (flaggedItems.length === 0) {
		console.log("[Report] No flagged items found. No email sent.");
		return;
	}

	console.log(
		`[Report] Found ${flaggedItems.length} flagged item(s). Generating report...`,
	);
	const buffer = await generateExcel(flaggedItems);
	await sendReportEmail(buffer);
	console.log("[Report] Report emailed successfully.");
}

runReport()
	.then(() => process.exit(0))
	.catch((err) => {
		console.error("[Report] Failed to send report:", err);
		process.exit(1);
	});
