import "dotenv/config";
import { runInventoryReport } from "../services/reportService";

runInventoryReport()
	.then(() => process.exit(0))
	.catch((err) => {
		console.error("[Report] Failed to send report:", err);
		process.exit(1);
	});
