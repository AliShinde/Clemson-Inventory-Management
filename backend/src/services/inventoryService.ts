import { inventoryModel } from "../models/inventoryModel";
import { historyModel } from "../models/historyModel";

export const inventoryService = {
	async getAllItems() {
		try {
			const items = await inventoryModel.findAll();
			return items;
		} catch (error: any) {
			throw new Error(error);
		}
	},

	async updateInventory(
		items: Array<{
			lotNumber: string;
			expiryDate: string;
			checkOutQty: number;
		}>,
	) {
		try {
			const results = [];

			for (const item of items) {
				const { lotNumber, expiryDate, checkOutQty } = item;

				// Validate input
				if (
					!lotNumber ||
					!expiryDate ||
					checkOutQty === undefined ||
					checkOutQty === null
				) {
					throw new Error(
						`Invalid item data: lotNumber=${lotNumber}, expiryDate=${expiryDate}, checkOutQty=${checkOutQty}`,
					);
				}

				// Convert date to PostgreSQL date format (YYYY-MM-DD)
				const formattedDate = new Date(expiryDate)
					.toISOString()
					.split("T")[0];

				// Get current item from database
				const currentItem =
					await inventoryModel.findByLotNumberAndExpiry(
						lotNumber,
						formattedDate,
					);

				if (!currentItem) {
					throw new Error(
						`Item with LotNumber ${lotNumber} and ExpiryDate ${expiryDate} not found`,
					);
				}

				const currentQuantity = currentItem.Quantity;

				// Calculate new quantity: old_quantity - checkout_quantity
				const newQuantity = currentQuantity - checkOutQty;

				// Validate that we have enough stock
				if (newQuantity < 0) {
					throw new Error(
						`Cannot checkout ${checkOutQty} units. Only ${currentQuantity} available for LotNumber ${lotNumber}`,
					);
				}

				// Update the database with new quantity
				const updatedItem = await inventoryModel.updateQuantity(
					lotNumber,
					formattedDate,
					newQuantity,
				);

				// If quantity hit 0, move item to history and delete from inventory
				if (newQuantity === 0) {
					await historyModel.insertItem(
						currentItem.ItemNumber,
						currentItem.LotNumber,
						currentItem.ProductName,
						formattedDate,
						0,
						currentItem.Location,
						currentItem["Received By"],
						currentItem.Supplier,
						currentItem.CLIAA,
						currentItem.Category ?? null,
						currentItem.StorageType ?? null,
					);
					await inventoryModel.deleteItem(lotNumber, formattedDate);
				}

				results.push({
					lotNumber,
					expiryDate,
					oldQuantity: currentQuantity,
					checkOutQty,
					newQuantity,
				});
			}

			return results;
		} catch (error: any) {
			throw error;
		}
	},

	async deleteInventory(
		items: Array<{
			lotNumber: string;
			expiryDate: string;
		}>,
	) {
		try {
			const results = [];

			for (const item of items) {
				const { lotNumber, expiryDate } = item;

				// Validate input
				if (!lotNumber || !expiryDate) {
					throw new Error(
						`Invalid item data: lotNumber=${lotNumber}, expiryDate=${expiryDate}`,
					);
				}

				// Convert date to PostgreSQL date format (YYYY-MM-DD)
				const formattedDate = new Date(expiryDate)
					.toISOString()
					.split("T")[0];

				// Permanently remove the item from inventory (no History archive)
				const deletedItem = await inventoryModel.deleteItem(
					lotNumber,
					formattedDate,
				);

				if (!deletedItem) {
					throw new Error(
						`Item with LotNumber ${lotNumber} and ExpiryDate ${expiryDate} not found`,
					);
				}

				results.push({
					lotNumber,
					expiryDate,
				});
			}

			return results;
		} catch (error: any) {
			throw error;
		}
	},

	async createItem(item: {
		itemNumber: string;
		lotNumber: string;
		productName: string;
		expiryDate: string;
		quantity: number;
		location: string;
		receivedBy: string;
		supplier: string;
		cliaa: boolean;
		threshold: number;
		category?: string | null;
		storageType?: string | null;
	}) {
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
				threshold,
				category,
				storageType,
			} = item;

			// Validate input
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
				throw new Error("All fields are required");
			}

			// Convert date to PostgreSQL date format (YYYY-MM-DD)
			const formattedDate = new Date(expiryDate)
				.toISOString()
				.split("T")[0];

			// Check if item already exists
			const existingItem = await inventoryModel.findByLotNumberAndExpiry(
				lotNumber,
				formattedDate,
			);

			if (existingItem) {
				throw new Error(
					`Item with LotNumber ${lotNumber} and ExpiryDate ${expiryDate} already exists`,
				);
			}

			const newItem = await inventoryModel.createItem(
				itemNumber,
				lotNumber,
				productName,
				formattedDate,
				quantity,
				location,
				receivedBy,
				supplier,
				cliaa,
				threshold,
				category ? category : null,
				storageType ? storageType : null,
			);

			return newItem;
		} catch (error: any) {
			throw error;
		}
	},
};
