import pool from "../dbconfig";

export const historyModel = {
	async findAll() {
		try {
			const query = 'SELECT * FROM "History" ORDER BY "depleted_at" DESC';
			const result = await pool.query(query);
			return result.rows;
		} catch (e) {
			console.log("Query failed", e);
			throw e;
		}
	},

	async insertItem(
		itemNumber: string,
		lotNumber: string,
		productName: string,
		expiryDate: string,
		quantity: number,
		location: string,
		receivedBy: string,
		supplier: string,
		cliaa: boolean,
	) {
		try {
			const query =
				'INSERT INTO "History" ("ItemNumber", "LotNumber", "ProductName", "ExpiryDate", "Quantity", "Location", "Received By", "Supplier", "CLIAA") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *';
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
			]);
			return result.rows[0];
		} catch (e) {
			console.log("Insert into History failed", e);
			throw e;
		}
	},
};
