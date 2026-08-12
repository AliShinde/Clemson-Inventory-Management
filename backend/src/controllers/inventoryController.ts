import { Request, Response } from "express";
import { inventoryService } from "../services/inventoryService";
import { runInventoryReport } from "../services/reportService";
import { error } from "console";

export const inventoryController = {
	async getAllItems(req: Request, res: Response) {
		try {
			const items = await inventoryService.getAllItems();
			res.status(200).json({
				sucess: true,
				items: items,
			});
		} catch (e: any) {
			res.status(500).json({
				success: false,
			});
		}
	},
	async updateInventory(req: Request, res: Response) {
		try {
			const { items } = req.body;
			if (!items || !Array.isArray(items)) {
				return res
					.status(400)
					.json({ error: "Checkout items is empty" });
			}

			const result = await inventoryService.updateInventory(items);

			res.status(200).json({
				success: true,
				message: "Inventory updated successfully",
				result,
			});
		} catch (e: any) {
			console.error("Error in inventory controller:", e);

			if (e.message && e.message.includes("not found")) {
				return res.status(404).json({ error: e.message });
			}
			if (e.message && e.message.includes("Cannot checkout")) {
				return res.status(400).json({ error: e.message });
			}

			res.status(500).json({ error: "Internal Server Error" });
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

			if (e.message && e.message.includes("not found")) {
				return res.status(404).json({ error: e.message });
			}

			res.status(500).json({ error: "Internal Server Error" });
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
			const {
				itemNumber,
				lotNumber,
				productName,
				expiryDate,
				quantity,
				location,
				receivedBy,
				supplier,
				cliaa,
				threshold = 5,
				category,
				storageType,
			} = req.body;

			if (
				!itemNumber ||
				!lotNumber ||
				!productName ||
				!expiryDate ||
				quantity === undefined ||
				!location ||
				!receivedBy ||
				!supplier
			) {
				return res
					.status(400)
					.json({ error: "All fields are required" });
			}

			const result = await inventoryService.createItem({
				itemNumber,
				lotNumber,
				productName,
				expiryDate,
				quantity,
				location,
				receivedBy,
				supplier,
				cliaa: cliaa ?? false,
				threshold: Number(threshold) || 5,
				category: category ?? null,
				storageType: storageType ?? null,
			});

			res.status(201).json({
				success: true,
				message: "Item created successfully",
				item: result,
			});
		} catch (e: any) {
			console.error("Error in create item controller:", e);

			if (e.message && e.message.includes("already exists")) {
				return res.status(400).json({ error: e.message });
			}

			res.status(500).json({ error: "Internal Server Error" });
		}
	},
};
