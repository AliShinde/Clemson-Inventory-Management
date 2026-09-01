import pool from "../dbconfig";

const COLUMNS = `
	"id", "ProductName", "Category", "LotNumber", "RefNumber",
	"ExpiryDate", "NoExpiry", "CountBy", "Quantity", "QuantityUnit",
	"StockLevel", "ParMode", "ParQuantity", "ParUnit", "ParLevel",
	"Location", "Received By", "Supplier", "CLIAA", "depleted_at"
`;

export const historyModel = {
	async findAll() {
		try {
			const query = `SELECT ${COLUMNS} FROM "History" ORDER BY "depleted_at" DESC`;
			const result = await pool.query(query);
			return result.rows;
		} catch (e) {
			console.log("Query failed", e);
			throw e;
		}
	},

	/**
	 * Archives a depleted row. Takes the row as read from Primary_inventory so
	 * the snapshot is a faithful copy; Quantity is forced to 0 because an item
	 * only reaches History by being fully checked out.
	 */
	async insertItem(row: Record<string, any>) {
		try {
			const query = `
				INSERT INTO "History" (
					"ProductName", "Category", "LotNumber", "RefNumber",
					"ExpiryDate", "NoExpiry", "CountBy", "Quantity", "QuantityUnit",
					"StockLevel", "ParMode", "ParQuantity", "ParUnit", "ParLevel",
					"Location", "Received By", "Supplier", "CLIAA"
				) VALUES (
					$1, $2, $3, $4, $5, $6, $7, $8, $9,
					$10, $11, $12, $13, $14, $15, $16, $17, $18
				) RETURNING ${COLUMNS}
			`;
			const result = await pool.query(query, [
				row.ProductName,
				row.Category,
				row.LotNumber ?? null,
				row.RefNumber ?? null,
				row.ExpiryDate ?? null,
				row.NoExpiry ?? false,
				row.CountBy,
				0,
				row.QuantityUnit ?? null,
				row.StockLevel ?? null,
				row.ParMode ?? "none",
				row.ParQuantity ?? null,
				row.ParUnit ?? null,
				row.ParLevel ?? null,
				row.Location,
				row["Received By"],
				row.Supplier,
				row.CLIAA ?? false,
			]);
			return result.rows[0];
		} catch (e) {
			console.log("Insert into History failed", e);
			throw e;
		}
	},
};
