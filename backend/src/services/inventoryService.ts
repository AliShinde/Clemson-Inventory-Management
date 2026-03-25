import { inventoryModel } from "../models/inventoryModel";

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
			);

			return newItem;
		} catch (error: any) {
			throw error;
		}
	},
};
