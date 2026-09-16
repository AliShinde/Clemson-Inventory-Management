import { inventoryModel, InventoryInput } from "../models/inventoryModel";
import { historyModel } from "../models/historyModel";

export const COUNT_UNITS = ["individual", "box", "pack", "sleeve"] as const;
export const COUNT_BY = [...COUNT_UNITS, "level"] as const;
export const STOCK_LEVELS = ["high", "medium", "low"] as const;
export const PAR_MODES = ["count", "level", "none"] as const;
// Which of the two inventories an item belongs to: the fixed clinic or the
// mobile clinic. Keep in sync with CATEGORIES in src/inventory.tsx — the
// /options endpoint serves this copy to the form.
export const CATEGORIES = ["Clinic", "Mobile"] as const;

export const inventoryService = {
	async getAllItems() {
		try {
			return await inventoryModel.findAll();
		} catch (error: any) {
			throw new Error(error);
		}
	},

	/**
	 * Checks stock out of counted items. Level-tracked items (CountBy = 'level')
	 * have no numeric quantity to decrement and are rejected here — they are
	 * adjusted through updateStockLevel instead.
	 */
	async updateInventory(
		items: Array<{ id: string; checkOutQty: number }>,
	) {
		const results = [];

		for (const item of items) {
			const { id, checkOutQty } = item;

			if (!id || checkOutQty === undefined || checkOutQty === null) {
				throw new Error(
					`Invalid item data: id=${id}, checkOutQty=${checkOutQty}`,
				);
			}

			const currentItem = await inventoryModel.findById(id);
			if (!currentItem) {
				throw new Error(`Item with id ${id} not found`);
			}

			if (currentItem.CountBy === "level") {
				throw new Error(
					`"${currentItem.ProductName}" is tracked by stock level, not by count, and cannot be checked out by quantity`,
				);
			}

			const currentQuantity = Number(currentItem.Quantity ?? 0);
			const qty = Number(checkOutQty);

			if (!Number.isFinite(qty) || qty <= 0) {
				throw new Error(
					`Checkout quantity for "${currentItem.ProductName}" must be greater than zero`,
				);
			}

			const newQuantity = currentQuantity - qty;
			if (newQuantity < 0) {
				throw new Error(
					`Cannot checkout ${qty}. Only ${currentQuantity} available for "${currentItem.ProductName}"`,
				);
			}

			await inventoryModel.updateQuantity(id, newQuantity);

			// Fully depleted: archive the snapshot, then drop it from live stock.
			if (newQuantity === 0) {
				await historyModel.insertItem(currentItem);
				await inventoryModel.deleteItem(id);
			}

			results.push({
				id,
				productName: currentItem.ProductName,
				oldQuantity: currentQuantity,
				checkOutQty: qty,
				newQuantity,
			});
		}

		return results;
	},

	/** Adjusts a level-tracked item to a new high/medium/low reading. */
	async updateStockLevel(items: Array<{ id: string; stockLevel: string }>) {
		const results = [];

		for (const { id, stockLevel } of items) {
			if (!id || !stockLevel) {
				throw new Error(
					`Invalid item data: id=${id}, stockLevel=${stockLevel}`,
				);
			}
			if (!STOCK_LEVELS.includes(stockLevel as any)) {
				throw new Error(
					`Stock level must be one of: ${STOCK_LEVELS.join(", ")}`,
				);
			}

			const currentItem = await inventoryModel.findById(id);
			if (!currentItem) {
				throw new Error(`Item with id ${id} not found`);
			}
			if (currentItem.CountBy !== "level") {
				throw new Error(
					`"${currentItem.ProductName}" is tracked by count, not by stock level`,
				);
			}

			const updated = await inventoryModel.updateStockLevel(id, stockLevel);
			results.push({
				id,
				productName: currentItem.ProductName,
				oldLevel: currentItem.StockLevel,
				newLevel: updated.StockLevel,
			});
		}

		return results;
	},

	async deleteInventory(items: Array<{ id: string }>) {
		const results = [];

		for (const { id } of items) {
			if (!id) {
				throw new Error(`Invalid item data: id=${id}`);
			}

			// Permanently removed — no History archive, unlike a full checkout.
			const deletedItem = await inventoryModel.deleteItem(id);
			if (!deletedItem) {
				throw new Error(`Item with id ${id} not found`);
			}

			results.push({ id, productName: deletedItem.ProductName });
		}

		return results;
	},

	async createItem(raw: Record<string, any>) {
		const productName = String(raw.productName ?? "").trim();
		const category = String(raw.category ?? "").trim();
		const supplier = String(raw.supplier ?? "").trim();
		const location = String(raw.location ?? "").trim();
		const receivedBy = String(raw.receivedBy ?? "").trim();
		const countBy = String(raw.countBy ?? "").trim();

		// Location and Received By are absent from the imported spreadsheet and
		// carry sentinel values there, but are required for anything staff enter
		// from here on, so the data improves over time rather than degrading.
		if (!productName || !category || !supplier || !location || !receivedBy) {
			throw new Error(
				"Product name, category, supplier, location and received by are required",
			);
		}
		if (!CATEGORIES.includes(category as any)) {
			throw new Error(`Category must be one of: ${CATEGORIES.join(", ")}`);
		}
		if (!COUNT_BY.includes(countBy as any)) {
			throw new Error(`Count by must be one of: ${COUNT_BY.join(", ")}`);
		}

		// --- expiry: a date, or explicitly "never expires", or unknown --------
		const noExpiry = Boolean(raw.noExpiry);
		let expiryDate: string | null = null;
		if (noExpiry && raw.expiryDate) {
			throw new Error(
				"An item marked as never expiring cannot also have an expiry date",
			);
		}
		if (!noExpiry && raw.expiryDate) {
			const parsed = new Date(raw.expiryDate);
			if (Number.isNaN(parsed.getTime())) {
				throw new Error("Expiry date is not a valid date");
			}
			expiryDate = parsed.toISOString().split("T")[0];
		}

		// --- quantity: counted, or an eyeballed level -------------------------
		let quantity: number | null = null;
		let quantityUnit: string | null = null;
		let stockLevel: string | null = null;

		if (countBy === "level") {
			stockLevel = raw.stockLevel ? String(raw.stockLevel) : null;
			if (stockLevel && !STOCK_LEVELS.includes(stockLevel as any)) {
				throw new Error(
					`Stock level must be one of: ${STOCK_LEVELS.join(", ")}`,
				);
			}
		} else {
			if (raw.quantity === undefined || raw.quantity === null || raw.quantity === "") {
				throw new Error("Quantity is required for counted items");
			}
			quantity = Number(raw.quantity);
			if (!Number.isFinite(quantity) || quantity < 0) {
				throw new Error("Quantity must be a number of zero or more");
			}
			quantityUnit = raw.quantityUnit ? String(raw.quantityUnit) : countBy;
			if (!COUNT_UNITS.includes(quantityUnit as any)) {
				throw new Error(
					`Quantity unit must be one of: ${COUNT_UNITS.join(", ")}`,
				);
			}
		}

		// --- par level: count / level / none ----------------------------------
		const parMode = String(raw.parMode ?? "none").trim();
		if (!PAR_MODES.includes(parMode as any)) {
			throw new Error(`Par mode must be one of: ${PAR_MODES.join(", ")}`);
		}

		let parQuantity: number | null = null;
		let parUnit: string | null = null;
		let parLevel: string | null = null;

		if (parMode === "count") {
			parQuantity = Number(raw.parQuantity);
			if (!Number.isFinite(parQuantity) || parQuantity < 0) {
				throw new Error("Par quantity must be a number of zero or more");
			}
			parUnit = raw.parUnit ? String(raw.parUnit) : quantityUnit ?? countBy;
			if (!COUNT_UNITS.includes(parUnit as any)) {
				throw new Error(`Par unit must be one of: ${COUNT_UNITS.join(", ")}`);
			}
		} else if (parMode === "level") {
			parLevel = raw.parLevel ? String(raw.parLevel) : null;
			if (!parLevel || !STOCK_LEVELS.includes(parLevel as any)) {
				throw new Error(
					`Par level must be one of: ${STOCK_LEVELS.join(", ")}`,
				);
			}
		}

		const input: InventoryInput = {
			productName,
			category,
			lotNumber: raw.lotNumber ? String(raw.lotNumber).trim() : null,
			refNumber: raw.refNumber ? String(raw.refNumber).trim() : null,
			expiryDate,
			noExpiry,
			countBy,
			quantity,
			quantityUnit,
			stockLevel,
			parMode,
			parQuantity,
			parUnit,
			parLevel,
			location,
			receivedBy,
			supplier,
			cliaa: Boolean(raw.cliaa),
		};

		return await inventoryModel.createItem(input);
	},
};
