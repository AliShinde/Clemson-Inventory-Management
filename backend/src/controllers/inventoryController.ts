import { Request, Response } from "express";
import {
	inventoryService,
	CATEGORIES,
	COUNT_BY,
	COUNT_UNITS,
	STOCK_LEVELS,
	PAR_MODES,
} from "../services/inventoryService";
import { runInventoryReport } from "../services/reportService";

/** Maps a service error onto a status code by its message. */
function statusFor(message: string): number {
	if (message.includes("not found")) return 404;
	if (
		message.includes("Cannot checkout") ||
		message.includes("required") ||
		message.includes("must be") ||
		message.includes("cannot be") ||
		message.includes("Invalid item data")
	) {
		return 400;
	}
	return 500;
}

export const inventoryController = {
	async getAllItems(req: Request, res: Response) {
		try {
			const items = await inventoryService.getAllItems();
			res.status(200).json({ success: true, items });
		} catch (e: any) {
			console.error("Error in inventory controller:", e);
			res.status(500).json({ success: false, error: "Internal Server Error" });
		}
	},

	/**
	 * The option lists the UI renders in its dropdowns. Served from the same
	 * constants the service validates against, so the form cannot offer a value
	 * the API would reject.
	 */
	async getOptions(req: Request, res: Response) {
		res.status(200).json({
			success: true,
			options: {
				categories: CATEGORIES,
				countBy: COUNT_BY,
				countUnits: COUNT_UNITS,
				stockLevels: STOCK_LEVELS,
				parModes: PAR_MODES,
			},
		});
	},

	async updateInventory(req: Request, res: Response) {
		try {
			const { items } = req.body;
			if (!items || !Array.isArray(items)) {
				return res.status(400).json({ error: "Checkout items is empty" });
			}

			const result = await inventoryService.updateInventory(items);
			res.status(200).json({
				success: true,
				message: "Inventory updated successfully",
				result,
			});
		} catch (e: any) {
			console.error("Error in inventory controller:", e);
			res.status(statusFor(e.message ?? "")).json({
				error: e.message || "Internal Server Error",
			});
		}
	},

	async updateStockLevel(req: Request, res: Response) {
		try {
			const { items } = req.body;
			if (!items || !Array.isArray(items)) {
				return res.status(400).json({ error: "No items provided" });
			}

			const result = await inventoryService.updateStockLevel(items);
			res.status(200).json({
				success: true,
				message: "Stock levels updated successfully",
				result,
			});
		} catch (e: any) {
			console.error("Error in stock level controller:", e);
			res.status(statusFor(e.message ?? "")).json({
				error: e.message || "Internal Server Error",
			});
		}
	},

	async deleteInventory(req: Request, res: Response) {
		try {
			const { items } = req.body;
			if (!items || !Array.isArray(items)) {
				return res
					.status(400)
					.json({ error: "No items provided for deletion" });
			}

			const result = await inventoryService.deleteInventory(items);
			res.status(200).json({
				success: true,
				message: "Inventory deleted successfully",
				result,
			});
		} catch (e: any) {
			console.error("Error in delete inventory controller:", e);
			res.status(statusFor(e.message ?? "")).json({
				error: e.message || "Internal Server Error",
			});
		}
	},

	async runReport(req: Request, res: Response) {
		try {
			const result = await runInventoryReport();
			res.status(200).json({
				success: true,
				message: result.emailed
					? `Report emailed for ${result.flaggedCount} flagged item(s).`
					: "No flagged items found. No report was sent.",
				...result,
			});
		} catch (e: any) {
			console.error("Error in run report controller:", e);
			res.status(500).json({
				error: "Failed to run report. Check email configuration and server logs.",
			});
		}
	},

	async createItem(req: Request, res: Response) {
		try {
			const result = await inventoryService.createItem(req.body);
			res.status(201).json({
				success: true,
				message: "Item created successfully",
				item: result,
			});
		} catch (e: any) {
			console.error("Error in create item controller:", e);
			res.status(statusFor(e.message ?? "")).json({
				error: e.message || "Internal Server Error",
			});
		}
	},
};
