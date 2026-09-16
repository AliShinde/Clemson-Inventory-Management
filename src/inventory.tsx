/**
 * Shared inventory vocabulary for the UI: the row shape, the option lists, the
 * display formatters, and the DataGrid column definitions.
 *
 * These used to be copy-pasted across ViewForm (five separate GridColDef
 * arrays), HistoryPage, and the backend's Excel report, so a schema change
 * meant editing six places. Everything display-related now lives here.
 */

import { GridColDef } from "@mui/x-data-grid";

// The API is served by the same Express process that serves this bundle, so
// relative URLs work in production. In development CRA proxies /api to :5000
// (see "proxy" in package.json).
export const API_BASE = process.env.REACT_APP_API_BASE ?? "";
export const api = (path: string) => `${API_BASE}${path}`;

export interface InventoryRow {
	id: string;
	ProductName: string;
	Category: string;
	LotNumber: string | null;
	RefNumber: string | null;
	ExpiryDate: string | null;
	NoExpiry: boolean;
	CountBy: CountBy;
	Quantity: number | string | null;
	QuantityUnit: CountUnit | null;
	StockLevel: StockLevel | null;
	ParMode: ParMode;
	ParQuantity: number | string | null;
	ParUnit: CountUnit | null;
	ParLevel: StockLevel | null;
	Location: string;
	"Received By": string;
	Supplier: string;
	CLIAA: boolean;
	depleted_at?: string;
}

export type CountUnit = "individual" | "box" | "pack" | "sleeve";
export type CountBy = CountUnit | "level";
export type StockLevel = "high" | "medium" | "low";
export type ParMode = "count" | "level" | "none";

export const COUNT_UNITS: CountUnit[] = ["individual", "box", "pack", "sleeve"];
export const COUNT_BY: CountBy[] = [...COUNT_UNITS, "level"];
export const STOCK_LEVELS: StockLevel[] = ["high", "medium", "low"];
export const PAR_MODES: ParMode[] = ["count", "level", "none"];

// Which of the two inventories an item belongs to: the fixed clinic or the
// mobile clinic. Must match CATEGORIES in backend/src/services/inventoryService.ts,
// which the API validates new entries against.
export const CATEGORIES = ["Clinic", "Mobile"];

// Sentinels written by the spreadsheet import for columns the sheet does not
// carry. Rendered in a muted style so the gaps are visible and staff know what
// still needs filling in.
export const SENTINEL_LOCATION = "Unassigned";
export const SENTINEL_RECEIVED_BY = "Imported";

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const PLURALS: Record<string, string> = {
	box: "boxes",
	pack: "packs",
	sleeve: "sleeves",
};

const pluralise = (n: number, unit?: string | null) => {
	if (!unit) return "";
	// "individual" is used adjectivally ("47 individual"), so it never inflects.
	if (n === 1 || unit === "individual") return unit;
	return PLURALS[unit] ?? unit + "s";
};

/** "47 individual", "2 boxes", or "High" — whichever way the item is tracked. */
export function formatStock(row: Partial<InventoryRow>): string {
	if (row.CountBy === "level") {
		return row.StockLevel ? capitalise(row.StockLevel) : "Not recorded";
	}
	if (row.Quantity === null || row.Quantity === undefined) return "";
	const n = Number(row.Quantity);
	return `${n} ${pluralise(n, row.QuantityUnit)}`.trim();
}

/** The restock trigger: "10 individual", "Low", or "No reorder". */
export function formatPar(row: Partial<InventoryRow>): string {
	if (row.ParMode === "level") {
		return row.ParLevel ? capitalise(row.ParLevel) : "";
	}
	if (
		row.ParMode === "count" &&
		row.ParQuantity !== null &&
		row.ParQuantity !== undefined
	) {
		const n = Number(row.ParQuantity);
		return `${n} ${pluralise(n, row.ParUnit)}`.trim();
	}
	return "No reorder";
}

/** Distinguishes "does not expire" from "we don't know". */
export function formatExpiry(row: Partial<InventoryRow>): string {
	if (row.NoExpiry) return "Does not expire";
	if (!row.ExpiryDate) return "Unknown";
	return new Date(row.ExpiryDate).toLocaleDateString();
}

/** True when the item is tracked by eyeball rather than a count. */
export const isLevelTracked = (row: Partial<InventoryRow>) =>
	row.CountBy === "level";

const MUTED = { color: "#B0BEC5", fontStyle: "italic" } as const;

/** Renders em-dash for nulls and a muted style for import sentinels. */
const softCell = (sentinel?: string) => (params: any) => {
	const v = params.value;
	if (v === null || v === undefined || v === "") {
		return <span style={MUTED}>—</span>;
	}
	if (sentinel && v === sentinel) {
		return <span style={MUTED}>{v}</span>;
	}
	return v;
};

/** The main inventory grid. */
export const inventoryColumns: GridColDef[] = [
	{ field: "Category", headerName: "Category", width: 150 },
	{ field: "ProductName", headerName: "Product", flex: 1, minWidth: 220 },
	{
		field: "LotNumber",
		headerName: "Lot #",
		width: 130,
		renderCell: softCell(),
	},
	{
		field: "RefNumber",
		headerName: "Ref #",
		width: 110,
		renderCell: softCell(),
	},
	{
		field: "ExpiryDate",
		headerName: "Expiry",
		width: 130,
		// Sort on the raw date but display the resolved label, so "Does not
		// expire" and "Unknown" do not sort as if they were dates.
		valueGetter: (_value: any, row: any) => row.ExpiryDate ?? null,
		renderCell: (params: any) => {
			const label = formatExpiry(params.row);
			return label === "Does not expire" || label === "Unknown" ? (
				<span style={MUTED}>{label}</span>
			) : (
				label
			);
		},
	},
	{
		field: "Stock",
		headerName: "In Stock",
		width: 130,
		sortable: false,
		renderCell: (params: any) => {
			const label = formatStock(params.row);
			return label === "Not recorded" ? (
				<span style={MUTED}>{label}</span>
			) : (
				label
			);
		},
	},
	{
		field: "Par",
		headerName: "Par Level",
		width: 120,
		sortable: false,
		renderCell: (params: any) => {
			const label = formatPar(params.row);
			return label === "No reorder" ? (
				<span style={MUTED}>{label}</span>
			) : (
				label
			);
		},
	},
	{
		field: "Location",
		headerName: "Location",
		width: 130,
		renderCell: softCell(SENTINEL_LOCATION),
	},
	{
		field: "Received By",
		headerName: "Received By",
		width: 130,
		renderCell: softCell(SENTINEL_RECEIVED_BY),
	},
	{ field: "Supplier", headerName: "Supplier", width: 140 },
	{
		field: "CLIAA",
		headerName: "CLIA",
		width: 70,
		renderCell: (params: any) => (params.value ? "Yes" : "No"),
	},
];

/** History adds the archive timestamp. */
export const historyColumns: GridColDef[] = [
	...inventoryColumns.filter((c) => c.field !== "Par"),
	{
		field: "depleted_at",
		headerName: "Depleted At",
		width: 170,
		valueFormatter: (value: any) =>
			value ? new Date(value).toLocaleString() : "",
	},
];

/** Compact read-only summary used inside the checkout and delete modals. */
export const summaryColumns: GridColDef[] = [
	{ field: "ProductName", headerName: "Product", flex: 1, minWidth: 200 },
	{
		field: "LotNumber",
		headerName: "Lot #",
		width: 120,
		renderCell: softCell(),
	},
	{
		field: "ExpiryDate",
		headerName: "Expiry",
		width: 130,
		valueGetter: (_value: any, row: any) => row.ExpiryDate ?? null,
		renderCell: (params: any) => formatExpiry(params.row),
	},
	{
		field: "Stock",
		headerName: "In Stock",
		width: 120,
		sortable: false,
		renderCell: (params: any) => formatStock(params.row),
	},
];
