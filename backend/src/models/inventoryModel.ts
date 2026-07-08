import pool from "../dbconfig";

export const inventoryModel = {
	async findAll() {
		try {
			const query = 'SELECT * FROM "Primary_inventory"';
			const result = await pool.query(query);
			return result.rows;
		} catch (e) {
			console.log("Query failed", e);
			throw e;
		}
	},

	async findFlaggedItems() {
		try {
			const query = `
				SELECT * FROM "Primary_inventory"
				WHERE "ExpiryDate" <= CURRENT_DATE + INTERVAL '7 days'
				   OR "Quantity" < "Threshold"
				ORDER BY "ExpiryDate" ASC
			`;
			const result = await pool.query(query);
			return result.rows;
		} catch (e) {
			console.log("Query failed", e);
			throw e;
		}
	},

	async findByLotNumberAndExpiry(lotNumber: string, expiryDate: string) {
		try {
			const query =
				'SELECT * FROM "Primary_inventory" WHERE "LotNumber" = $1 AND "ExpiryDate" = $2';
			const result = await pool.query(query, [lotNumber, expiryDate]);
			return result.rows[0];
		} catch (e) {
			console.log("Query failed", e);
			throw e;
		}
	},

	async updateQuantity(
		lotNumber: string,
		expiryDate: string,
		newQuantity: number,
	) {
		try {
			const query =
				'UPDATE "Primary_inventory" SET "Quantity" = $1 WHERE "LotNumber" = $2 AND "ExpiryDate" = $3 RETURNING *';
			const result = await pool.query(query, [
				newQuantity,
				lotNumber,
				expiryDate,
			]);
			return result.rows[0];
		} catch (e) {
			console.log("Update failed", e);
			throw e;
		}
	},

	async createItem(
		itemNumber: string,
		lotNumber: string,
		productName: string,
		expiryDate: string,
		quantity: number,
		location: string,
		receivedBy: string,
		supplier: string,
		cliaa: boolean,
		threshold: number,
		category: string | null,
		storageType: string | null,
	) {
		try {
			const query =
				'INSERT INTO "Primary_inventory" ("ItemNumber", "LotNumber", "ProductName", "ExpiryDate", "Quantity", "Location", "Received By", "Supplier", "CLIAA", "Threshold", "Category", "StorageType") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *';
			const result = await pool.query(query, [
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
			]);
			return result.rows[0];
		} catch (e) {
			console.log("Insert failed", e);
			throw e;
		}
	},

	async deleteItem(lotNumber: string, expiryDate: string) {
		try {
			const query =
				'DELETE FROM "Primary_inventory" WHERE "LotNumber" = $1 AND "ExpiryDate" = $2 RETURNING *';
			const result = await pool.query(query, [lotNumber, expiryDate]);
			return result.rows[0];
		} catch (e) {
			console.log("Delete failed", e);
			throw e;
		}
	},
};
