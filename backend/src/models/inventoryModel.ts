import pool from "../dbconfig";

export interface InventoryInput {
	productName: string;
	category: string;
	lotNumber: string | null;
	refNumber: string | null;
	expiryDate: string | null;
	noExpiry: boolean;
	countBy: string;
	quantity: number | null;
	quantityUnit: string | null;
	stockLevel: string | null;
	parMode: string;
	parQuantity: number | null;
	parUnit: string | null;
	parLevel: string | null;
	location: string;
	receivedBy: string;
	supplier: string;
	cliaa: boolean;
}

const COLUMNS = `
	"id", "ProductName", "Category", "LotNumber", "RefNumber",
	"ExpiryDate", "NoExpiry", "CountBy", "Quantity", "QuantityUnit",
	"StockLevel", "ParMode", "ParQuantity", "ParUnit", "ParLevel",
	"Location", "Received By", "Supplier", "CLIAA"
`;

export const inventoryModel = {
	async findAll() {
		try {
			const query = `SELECT ${COLUMNS} FROM "Primary_inventory" ORDER BY "Category", "ProductName"`;
			const result = await pool.query(query);
			return result.rows;
		} catch (e) {
			console.log("Query failed", e);
			throw e;
		}
	},

	/**
	 * Items needing attention, for the daily alert report. An item is flagged if:
	 *
	 *   - it expires within 7 days (items marked NoExpiry are never flagged on
	 *     expiry, and a NULL ExpiryDate means "unknown", which we cannot judge);
	 *   - it is counted and has fallen to or below its par quantity;
	 *   - it is level-tracked and has fallen to or below its par level.
	 *
	 * ParMode 'none' is the sheet's "no reorder" — those items are never flagged
	 * on stock, but still flag on expiry.
	 *
	 * Quantity is only compared when "QuantityUnit" matches "ParUnit". Six items
	 * are counted individually but stocked as unopened boxes (e.g. 2 boxes of
	 * syringes against a par of 10 individual), and comparing those numbers
	 * directly would raise a false alarm on every report. Those rows are
	 * reported separately by findUncomparableItems().
	 */
	async findFlaggedItems() {
		try {
			const query = `
				SELECT ${COLUMNS},
					("ExpiryDate" IS NOT NULL
						AND "ExpiryDate" <= CURRENT_DATE + INTERVAL '7 days') AS "flaggedExpiry",
					(
						("ParMode" = 'count'
							AND "QuantityUnit" IS NOT DISTINCT FROM "ParUnit"
							AND "Quantity" <= "ParQuantity")
						OR ("ParMode" = 'level'
							AND ${levelOrd('"StockLevel"')} > 0
							AND ${levelOrd('"StockLevel"')} <= ${levelOrd('"ParLevel"')})
					) AS "flaggedStock"
				FROM "Primary_inventory"
				WHERE (
					"ExpiryDate" IS NOT NULL
					AND "ExpiryDate" <= CURRENT_DATE + INTERVAL '7 days'
				) OR (
					"ParMode" = 'count'
					AND "QuantityUnit" IS NOT DISTINCT FROM "ParUnit"
					AND "Quantity" <= "ParQuantity"
				) OR (
					"ParMode" = 'level'
					AND ${levelOrd('"StockLevel"')} > 0
					AND ${levelOrd('"StockLevel"')} <= ${levelOrd('"ParLevel"')}
				)
				ORDER BY "ExpiryDate" ASC NULLS LAST, "Category", "ProductName"
			`;
			const result = await pool.query(query);
			return result.rows;
		} catch (e) {
			console.log("Query failed", e);
			throw e;
		}
	},

	/**
	 * Counted items whose stock unit differs from their par unit, so the two
	 * cannot be compared numerically. Surfaced in the report so staff can fix
	 * the units rather than have the mismatch silently suppress an alert.
	 */
	async findUncomparableItems() {
		try {
			const query = `
				SELECT ${COLUMNS} FROM "Primary_inventory"
				WHERE "ParMode" = 'count'
				  AND "QuantityUnit" IS DISTINCT FROM "ParUnit"
				ORDER BY "Category", "ProductName"
			`;
			const result = await pool.query(query);
			return result.rows;
		} catch (e) {
			console.log("Query failed", e);
			throw e;
		}
	},

	async findById(id: string) {
		try {
			const query = `SELECT ${COLUMNS} FROM "Primary_inventory" WHERE "id" = $1`;
			const result = await pool.query(query, [id]);
			return result.rows[0];
		} catch (e) {
			console.log("Query failed", e);
			throw e;
		}
	},

	async updateQuantity(id: string, newQuantity: number) {
		try {
			const query = `UPDATE "Primary_inventory" SET "Quantity" = $1 WHERE "id" = $2 RETURNING ${COLUMNS}`;
			const result = await pool.query(query, [newQuantity, id]);
			return result.rows[0];
		} catch (e) {
			console.log("Update failed", e);
			throw e;
		}
	},

	async updateStockLevel(id: string, stockLevel: string) {
		try {
			const query = `UPDATE "Primary_inventory" SET "StockLevel" = $1 WHERE "id" = $2 RETURNING ${COLUMNS}`;
			const result = await pool.query(query, [stockLevel, id]);
			return result.rows[0];
		} catch (e) {
			console.log("Update failed", e);
			throw e;
		}
	},

	async createItem(item: InventoryInput) {
		try {
			const query = `
				INSERT INTO "Primary_inventory" (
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
				item.productName,
				item.category,
				item.lotNumber,
				item.refNumber,
				item.expiryDate,
				item.noExpiry,
				item.countBy,
				item.quantity,
				item.quantityUnit,
				item.stockLevel,
				item.parMode,
				item.parQuantity,
				item.parUnit,
				item.parLevel,
				item.location,
				item.receivedBy,
				item.supplier,
				item.cliaa,
			]);
			return result.rows[0];
		} catch (e) {
			console.log("Insert failed", e);
			throw e;
		}
	},

	async deleteItem(id: string) {
		try {
			const query = `DELETE FROM "Primary_inventory" WHERE "id" = $1 RETURNING ${COLUMNS}`;
			const result = await pool.query(query, [id]);
			return result.rows[0];
		} catch (e) {
			console.log("Delete failed", e);
			throw e;
		}
	},
};

/** Maps high/medium/low onto 3/2/1 so levels can be compared in SQL. */
function levelOrd(col: string): string {
	return `(CASE ${col} WHEN 'high' THEN 3 WHEN 'medium' THEN 2 WHEN 'low' THEN 1 ELSE 0 END)`;
}
