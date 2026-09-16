import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import { DataGrid, GridColDef, GridRowSelectionModel } from "@mui/x-data-grid";
import {
	Button,
	Modal,
	Alert,
	TextField,
	MenuItem,
	Stack,
	Paper,
	Typography,
	InputAdornment,
	Checkbox,
	FormControlLabel,
	Divider,
	Snackbar,
	CircularProgress,
	Chip,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ShoppingCartCheckoutIcon from "@mui/icons-material/ShoppingCartCheckout";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import RefreshIcon from "@mui/icons-material/Refresh";
import HistoryIcon from "@mui/icons-material/History";
import AssessmentIcon from "@mui/icons-material/Assessment";
import TuneIcon from "@mui/icons-material/Tune";

import {
	api,
	CATEGORIES,
	COUNT_BY,
	COUNT_UNITS,
	InventoryRow,
	PAR_MODES,
	STOCK_LEVELS,
	formatStock,
	inventoryColumns,
	isLevelTracked,
	summaryColumns,
} from "../inventory.tsx";

/** Blank create form. Kept as a factory so resets cannot miss a field. */
const emptyEntry = () => ({
	productName: "",
	category: "",
	lotNumber: "",
	refNumber: "",
	expiryDate: "",
	noExpiry: false,
	countBy: "individual",
	quantity: "" as number | string,
	quantityUnit: "",
	stockLevel: "",
	parMode: "count",
	parQuantity: "" as number | string,
	parUnit: "",
	parLevel: "",
	location: "",
	receivedBy: "",
	supplier: "",
	cliaa: false,
});

type NewEntryData = ReturnType<typeof emptyEntry>;

export default function ViewForm() {
	const location = useLocation();
	const navigate = useNavigate();

	const [data, setData] = useState<InventoryRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);

	const [rowSelectionModel, setRowSelectionModel] =
		useState<GridRowSelectionModel>({
			type: "include",
			ids: new Set<string>(),
		});

	// Checkout modal
	const [open, setOpen] = useState(false);
	const [selectedRows, setSelectedRows] = useState<any[]>([]);
	const [checkoutStep, setCheckoutStep] = useState<"edit" | "confirm">("edit");
	const [errorMessage, setErrorMessage] = useState<string | null>(null);

	// Stock-level modal (for level-tracked items)
	const [levelOpen, setLevelOpen] = useState(false);
	const [levelRows, setLevelRows] = useState<any[]>([]);
	const [levelError, setLevelError] = useState<string | null>(null);

	// Delete modal
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [deleteRows, setDeleteRows] = useState<InventoryRow[]>([]);
	const [deleteErrorMessage, setDeleteErrorMessage] = useState<string | null>(
		null,
	);

	// Create modal
	const [createOpen, setCreateOpen] = useState(false);
	const [newEntry, setNewEntry] = useState<NewEntryData>(emptyEntry());
	const [createErrorMessage, setCreateErrorMessage] = useState<string | null>(
		null,
	);
	const [createStep, setCreateStep] = useState<"form" | "confirm">("form");

	// Search / filter
	const [searchQuery, setSearchQuery] = useState("");
	const [searchField, setSearchField] = useState<
		"all" | "product" | "lot" | "ref"
	>("all");
	const [categoryFilter, setCategoryFilter] = useState<string>("all");

	// Manual report run
	const [reportRunning, setReportRunning] = useState(false);
	const [snackbar, setSnackbar] = useState<{
		open: boolean;
		severity: "success" | "error";
		message: string;
	}>({ open: false, severity: "success", message: "" });

	const notify = (severity: "success" | "error", message: string) =>
		setSnackbar({ open: true, severity, message });

	const refreshData = useCallback(async () => {
		try {
			setLoadError(null);
			const res = await fetch(api("/api/inventoryDisplay"));
			if (!res.ok) throw new Error(`Server returned ${res.status}`);
			const json = await res.json();
			setData(json.items ?? []);
		} catch (e) {
			setData([]);
			setLoadError(
				e instanceof Error ? e.message : "Failed to load inventory",
			);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		refreshData();
	}, [refreshData]);

	// Auto-open the create modal when navigated here from the main page.
	useEffect(() => {
		if (location.state?.openCreate) {
			setCreateOpen(true);
			window.history.replaceState({}, document.title);
		}
	}, [location.state]);

	const selectedIds = useMemo(
		() =>
			rowSelectionModel.type === "include"
				? Array.from(rowSelectionModel.ids).map(String)
				: [],
		[rowSelectionModel],
	);

	const selectedData = useMemo(
		() => data.filter((row) => selectedIds.includes(String(row.id))),
		[data, selectedIds],
	);

	// ---------------------------------------------------------------- checkout

	const handleCheckoutOpen = () => {
		// Level-tracked items have no numeric quantity to decrement; they are
		// adjusted through the Set Level action instead.
		const countable = selectedData.filter((r) => !isLevelTracked(r));
		const skipped = selectedData.length - countable.length;

		setSelectedRows(countable.map((row) => ({ ...row, checkOutQty: 0 })));
		setErrorMessage(
			skipped > 0
				? `${skipped} level-tracked item${skipped > 1 ? "s were" : " was"} excluded — use "Set Level" for those.`
				: null,
		);
		setCheckoutStep("edit");
		setOpen(true);
	};

	const handleClose = () => {
		setOpen(false);
		setErrorMessage(null);
		setCheckoutStep("edit");
	};

	const checkoutCols: GridColDef[] = useMemo(
		() => [
			...summaryColumns,
			{
				field: "checkOutQty",
				headerName: "Checkout Qty",
				width: 130,
				editable: checkoutStep === "edit",
				type: "number",
			},
		],
		[checkoutStep],
	);

	const handleCheckoutReview = () => {
		const total = selectedRows.reduce(
			(sum, row) => sum + Number(row.checkOutQty || 0),
			0,
		);
		if (total <= 0) {
			setErrorMessage("Enter a checkout quantity for at least one item");
			return;
		}
		const over = selectedRows.find(
			(row) => Number(row.checkOutQty || 0) > Number(row.Quantity ?? 0),
		);
		if (over) {
			setErrorMessage(
				`Cannot check out ${over.checkOutQty} of "${over.ProductName}" — only ${formatStock(over)} in stock.`,
			);
			return;
		}
		setErrorMessage(null);
		setCheckoutStep("confirm");
	};

	const confirmCheckout = async () => {
		const items = selectedRows
			.filter((row) => Number(row.checkOutQty || 0) > 0)
			.map((row) => ({ id: row.id, checkOutQty: Number(row.checkOutQty) }));
		try {
			setErrorMessage(null);
			const response = await fetch(api("/api/inventoryUpdate"), {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ items }),
			});
			if (!response.ok) {
				const errorData = await response.json();
				setErrorMessage(errorData.error || "Failed to update");
				setCheckoutStep("edit");
				setSelectedRows((prev) =>
					prev.map((row) => ({ ...row, checkOutQty: 0 })),
				);
				return;
			}
			setRowSelectionModel({ type: "include", ids: new Set<string>() });
			await refreshData();
			handleClose();
			notify("success", `Checked out ${items.length} item(s).`);
		} catch (e) {
			setErrorMessage(
				e instanceof Error ? e.message : "Error occurred in update",
			);
			setCheckoutStep("edit");
			setSelectedRows((prev) =>
				prev.map((row) => ({ ...row, checkOutQty: 0 })),
			);
		}
	};

	// ------------------------------------------------------------- stock level

	const handleLevelOpen = () => {
		const levelled = selectedData.filter(isLevelTracked);
		setLevelRows(levelled.map((row) => ({ ...row, newLevel: row.StockLevel ?? "" })));
		setLevelError(
			levelled.length === 0
				? "None of the selected items are tracked by stock level."
				: null,
		);
		setLevelOpen(true);
	};

	const confirmLevels = async () => {
		const items = levelRows
			.filter((row) => row.newLevel && row.newLevel !== row.StockLevel)
			.map((row) => ({ id: row.id, stockLevel: row.newLevel }));
		if (items.length === 0) {
			setLevelError("No changes to save.");
			return;
		}
		try {
			setLevelError(null);
			const response = await fetch(api("/api/inventoryStockLevel"), {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ items }),
			});
			if (!response.ok) {
				const errorData = await response.json();
				setLevelError(errorData.error || "Failed to update stock levels");
				return;
			}
			setRowSelectionModel({ type: "include", ids: new Set<string>() });
			await refreshData();
			setLevelOpen(false);
			notify("success", `Updated ${items.length} stock level(s).`);
		} catch (e) {
			setLevelError(
				e instanceof Error ? e.message : "Error updating stock levels",
			);
		}
	};

	// ------------------------------------------------------------------ delete

	const handleDeleteOpen = () => {
		setDeleteRows(selectedData);
		setDeleteErrorMessage(null);
		setDeleteOpen(true);
	};

	const confirmDelete = async () => {
		try {
			setDeleteErrorMessage(null);
			const response = await fetch(api("/api/inventoryDelete"), {
				method: "DELETE",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					items: deleteRows.map((row) => ({ id: row.id })),
				}),
			});
			if (!response.ok) {
				const errorData = await response.json();
				setDeleteErrorMessage(errorData.error || "Failed to delete");
				return;
			}
			setRowSelectionModel({ type: "include", ids: new Set<string>() });
			await refreshData();
			setDeleteOpen(false);
			notify("success", `Deleted ${deleteRows.length} item(s).`);
		} catch (e) {
			setDeleteErrorMessage(
				e instanceof Error ? e.message : "Error occurred in delete",
			);
		}
	};

	// ------------------------------------------------------------------ create

	const handleCreateClose = () => {
		setCreateOpen(false);
		setCreateErrorMessage(null);
		setCreateStep("form");
		setNewEntry(emptyEntry());
	};

	const levelTracked = newEntry.countBy === "level";

	const validateNewEntry = (): string | null => {
		if (
			!newEntry.productName ||
			!newEntry.category ||
			!newEntry.supplier ||
			!newEntry.location ||
			!newEntry.receivedBy
		) {
			return "Product, category, supplier, location and received by are required";
		}
		if (newEntry.noExpiry && newEntry.expiryDate) {
			return "An item marked as never expiring cannot also have an expiry date";
		}
		if (levelTracked) {
			if (!newEntry.stockLevel) return "Select a stock level";
		} else if (newEntry.quantity === "") {
			return "Quantity is required for counted items";
		}
		if (newEntry.parMode === "count" && newEntry.parQuantity === "") {
			return "Par quantity is required";
		}
		if (newEntry.parMode === "level" && !newEntry.parLevel) {
			return "Par level is required";
		}
		return null;
	};

	const handleCreateReview = () => {
		const err = validateNewEntry();
		if (err) {
			setCreateErrorMessage(err);
			return;
		}
		setCreateErrorMessage(null);
		setCreateStep("confirm");
	};

	const createNewEntry = async () => {
		const err = validateNewEntry();
		if (err) {
			setCreateErrorMessage(err);
			setCreateStep("form");
			return;
		}
		try {
			setCreateErrorMessage(null);
			const response = await fetch(api("/api/inventoryCreate"), {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					productName: newEntry.productName,
					category: newEntry.category,
					lotNumber: newEntry.lotNumber || null,
					refNumber: newEntry.refNumber || null,
					expiryDate: newEntry.noExpiry ? null : newEntry.expiryDate || null,
					noExpiry: newEntry.noExpiry,
					countBy: newEntry.countBy,
					quantity: levelTracked ? null : Number(newEntry.quantity),
					quantityUnit: levelTracked
						? null
						: newEntry.quantityUnit || newEntry.countBy,
					stockLevel: levelTracked ? newEntry.stockLevel : null,
					parMode: newEntry.parMode,
					parQuantity:
						newEntry.parMode === "count" ? Number(newEntry.parQuantity) : null,
					parUnit:
						newEntry.parMode === "count"
							? newEntry.parUnit || newEntry.quantityUnit || newEntry.countBy
							: null,
					parLevel: newEntry.parMode === "level" ? newEntry.parLevel : null,
					location: newEntry.location,
					receivedBy: newEntry.receivedBy,
					supplier: newEntry.supplier,
					cliaa: newEntry.cliaa,
				}),
			});
			if (!response.ok) {
				const errorData = await response.json();
				setCreateErrorMessage(errorData.error || "Failed to create item");
				setCreateStep("form");
				return;
			}
			await refreshData();
			handleCreateClose();
			notify("success", "Item created.");
		} catch (e) {
			setCreateErrorMessage(
				e instanceof Error ? e.message : "Error occurred while creating item",
			);
			setCreateStep("form");
		}
	};

	// ------------------------------------------------------------------ report

	const runReport = async () => {
		try {
			setReportRunning(true);
			const response = await fetch(api("/api/runReport"), { method: "POST" });
			const json = await response.json();
			if (!response.ok) throw new Error(json.error || "Failed to run report");
			notify("success", json.message || "Report run complete.");
		} catch (e) {
			notify(
				"error",
				e instanceof Error ? e.message : "Error occurred while running report",
			);
		} finally {
			setReportRunning(false);
		}
	};

	// ------------------------------------------------------------------ search

	const visibleRows = useMemo(() => {
		const q = searchQuery.toLowerCase().trim();
		const inField = (v?: string | null) => (v ?? "").toLowerCase().includes(q);
		return data.filter((row) => {
			if (categoryFilter !== "all" && row.Category !== categoryFilter) {
				return false;
			}
			if (!q) return true;
			switch (searchField) {
				case "product":
					return inField(row.ProductName);
				case "lot":
					return inField(row.LotNumber);
				case "ref":
					return inField(row.RefNumber);
				default:
					return (
						inField(row.ProductName) ||
						inField(row.LotNumber) ||
						inField(row.RefNumber) ||
						inField(row.Category)
					);
			}
		});
	}, [data, searchQuery, searchField, categoryFilter]);

	const modalStyle = {
		position: "absolute",
		top: "50%",
		left: "50%",
		transform: "translate(-50%, -50%)",
		width: "90%",
		maxWidth: 640,
		maxHeight: "85vh",
		overflow: "auto",
		bgcolor: "background.paper",
		border: "none",
		borderRadius: 2,
		boxShadow: "0 8px 30px rgba(0, 77, 64, 0.15)",
		p: 3,
	};

	const gridSx = {
		backgroundColor: "#FFFFFF",
		border: "1px solid #E0E8E7",
		borderRadius: 2,
		fontSize: 13,
		height: "100%",
		"& .MuiDataGrid-columnHeaders": {
			backgroundColor: "#F8F6FA",
			borderBottom: "2px solid #522D80",
			fontSize: 12,
			fontWeight: 600,
			color: "#37474F",
		},
		"& .MuiDataGrid-row:nth-of-type(even)": { backgroundColor: "#FAFCFC" },
		"& .MuiDataGrid-row:hover": { backgroundColor: "#EDE7F6" },
		"& .MuiDataGrid-row.Mui-selected": {
			backgroundColor: "#D1C4E9",
			"&:hover": { backgroundColor: "#B39DDB" },
		},
		"& .MuiDataGrid-cell:focus": { outline: "2px solid #522D80" },
		"& .MuiCheckbox-root.Mui-checked": { color: "#522D80" },
	};

	return (
		<Box
			sx={{
				display: "flex",
				flexDirection: "column",
				height: "calc(100vh - 48px)",
			}}>
			{/* Toolbar */}
			<Paper
				elevation={0}
				sx={{
					px: 2,
					py: 1,
					borderRadius: 0,
					borderBottom: "1px solid #E0E8E7",
					backgroundColor: "#FFFFFF",
					display: "flex",
					alignItems: "center",
					gap: 1,
					flexWrap: "wrap",
				}}>
				<Button
					onClick={() => navigate("/")}
					size="small"
					color="secondary"
					startIcon={<ArrowBackIcon sx={{ fontSize: 16 }} />}>
					Back
				</Button>
				<Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
				<Button
					onClick={() => setCreateOpen(true)}
					size="small"
					variant="contained"
					color="primary"
					startIcon={<AddCircleOutlineIcon sx={{ fontSize: 16 }} />}>
					Create
				</Button>
				<Button
					onClick={handleCheckoutOpen}
					size="small"
					variant="outlined"
					color="primary"
					disabled={selectedIds.length === 0}
					startIcon={<ShoppingCartCheckoutIcon sx={{ fontSize: 16 }} />}>
					Check Out
				</Button>
				<Button
					onClick={handleLevelOpen}
					size="small"
					variant="outlined"
					color="primary"
					disabled={selectedIds.length === 0}
					startIcon={<TuneIcon sx={{ fontSize: 16 }} />}>
					Set Level
				</Button>
				<Button
					onClick={handleDeleteOpen}
					size="small"
					variant="outlined"
					color="error"
					disabled={selectedIds.length === 0}
					startIcon={<DeleteOutlineIcon sx={{ fontSize: 16 }} />}>
					Delete
				</Button>
				<Button
					onClick={refreshData}
					size="small"
					color="secondary"
					startIcon={<RefreshIcon sx={{ fontSize: 16 }} />}>
					Refresh
				</Button>
				<Button
					onClick={() => navigate("/history")}
					size="small"
					color="secondary"
					startIcon={<HistoryIcon sx={{ fontSize: 16 }} />}>
					History
				</Button>
				<Button
					onClick={runReport}
					size="small"
					color="secondary"
					disabled={reportRunning}
					startIcon={
						reportRunning ? (
							<CircularProgress size={14} color="inherit" />
						) : (
							<AssessmentIcon sx={{ fontSize: 16 }} />
						)
					}>
					{reportRunning ? "Running…" : "Run Report"}
				</Button>

				<Stack
					direction="row"
					spacing={1}
					sx={{ ml: "auto", alignItems: "center" }}>
					<Chip
						size="small"
						label={`${visibleRows.length} of ${data.length}`}
						sx={{ fontSize: 12, backgroundColor: "#EDE7F6" }}
					/>
					<TextField
						select
						label="Category"
						size="small"
						value={categoryFilter}
						onChange={(e) => setCategoryFilter(e.target.value)}
						sx={{
							minWidth: 160,
							"& .MuiOutlinedInput-root": { height: 34, fontSize: 13 },
						}}>
						<MenuItem value="all">All inventories</MenuItem>
						{CATEGORIES.map((c) => (
							<MenuItem key={c} value={c}>
								{c}
							</MenuItem>
						))}
					</TextField>
					<TextField
						select
						label="Search by"
						size="small"
						value={searchField}
						onChange={(e) => setSearchField(e.target.value as any)}
						sx={{
							minWidth: 120,
							"& .MuiOutlinedInput-root": { height: 34, fontSize: 13 },
						}}>
						<MenuItem value="all">All</MenuItem>
						<MenuItem value="product">Product</MenuItem>
						<MenuItem value="lot">Lot #</MenuItem>
						<MenuItem value="ref">Ref #</MenuItem>
					</TextField>
					<TextField
						placeholder="Search..."
						variant="outlined"
						size="small"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						InputProps={{
							startAdornment: (
								<InputAdornment position="start">
									<SearchIcon sx={{ color: "#90A4AE", fontSize: 18 }} />
								</InputAdornment>
							),
						}}
						sx={{
							minWidth: 200,
							"& .MuiOutlinedInput-root": { height: 34, fontSize: 13 },
						}}
					/>
				</Stack>
			</Paper>

			{/* Checkout modal */}
			<Modal open={open} onClose={handleClose}>
				<Box sx={modalStyle}>
					<Typography
						variant="h6"
						sx={{
							color: "#263238",
							mb: 2,
							display: "flex",
							alignItems: "center",
							gap: 1,
						}}>
						<ShoppingCartCheckoutIcon sx={{ color: "#522D80" }} /> Check Out
					</Typography>
					{errorMessage && (
						<Alert
							severity={checkoutStep === "edit" ? "warning" : "error"}
							sx={{ mb: 2 }}
							onClose={() => setErrorMessage(null)}>
							{errorMessage}
						</Alert>
					)}
					{selectedRows.length > 0 ? (
						<>
							{checkoutStep === "confirm" && (
								<Alert severity="info" sx={{ mb: 2 }}>
									Please review the checkout details below before confirming.
								</Alert>
							)}
							<DataGrid
								rows={selectedRows}
								columns={checkoutCols}
								autoHeight
								hideFooter
								disableRowSelectionOnClick
								processRowUpdate={(newRow) => {
									setSelectedRows((prev) =>
										prev.map((row) => (row.id === newRow.id ? newRow : row)),
									);
									return newRow;
								}}
								sx={{ border: "1px solid #E0E8E7", fontSize: 13 }}
							/>
						</>
					) : (
						<Typography sx={{ color: "#90A4AE", py: 2 }}>
							No countable items selected
						</Typography>
					)}
					<Stack
						direction="row"
						spacing={1.5}
						sx={{ mt: 2, justifyContent: "flex-end" }}>
						{checkoutStep === "edit" ? (
							<>
								<Button onClick={handleClose} size="small" color="secondary">
									Cancel
								</Button>
								<Button
									onClick={handleCheckoutReview}
									size="small"
									variant="contained"
									color="primary"
									disabled={selectedRows.length === 0}>
									Review
								</Button>
							</>
						) : (
							<>
								<Button
									onClick={() => setCheckoutStep("edit")}
									size="small"
									color="secondary"
									startIcon={<ArrowBackIcon sx={{ fontSize: 16 }} />}>
									Back
								</Button>
								<Button
									onClick={confirmCheckout}
									size="small"
									variant="contained"
									color="primary">
									Confirm Checkout
								</Button>
							</>
						)}
					</Stack>
				</Box>
			</Modal>

			{/* Stock level modal */}
			<Modal open={levelOpen} onClose={() => setLevelOpen(false)}>
				<Box sx={modalStyle}>
					<Typography
						variant="h6"
						sx={{
							color: "#263238",
							mb: 2,
							display: "flex",
							alignItems: "center",
							gap: 1,
						}}>
						<TuneIcon sx={{ color: "#522D80" }} /> Set Stock Level
					</Typography>
					{levelError && (
						<Alert
							severity="warning"
							sx={{ mb: 2 }}
							onClose={() => setLevelError(null)}>
							{levelError}
						</Alert>
					)}
					{levelRows.length > 0 && (
						<Stack spacing={2}>
							{levelRows.map((row) => (
								<Stack
									key={row.id}
									direction="row"
									spacing={2}
									alignItems="center">
									<Box sx={{ flex: 1 }}>
										<Typography sx={{ fontSize: 13, color: "#263238" }}>
											{row.ProductName}
										</Typography>
										<Typography sx={{ fontSize: 11, color: "#90A4AE" }}>
											{row.Category}
											{row.LotNumber ? ` · Lot ${row.LotNumber}` : ""}
										</Typography>
									</Box>
									<TextField
										select
										label="Level"
										size="small"
										value={row.newLevel}
										onChange={(e) =>
											setLevelRows((prev) =>
												prev.map((r) =>
													r.id === row.id
														? { ...r, newLevel: e.target.value }
														: r,
												),
											)
										}
										sx={{ minWidth: 140 }}>
										{STOCK_LEVELS.map((l) => (
											<MenuItem key={l} value={l}>
												{l.charAt(0).toUpperCase() + l.slice(1)}
											</MenuItem>
										))}
									</TextField>
								</Stack>
							))}
						</Stack>
					)}
					<Stack
						direction="row"
						spacing={1.5}
						sx={{ mt: 3, justifyContent: "flex-end" }}>
						<Button
							onClick={() => setLevelOpen(false)}
							size="small"
							color="secondary">
							Cancel
						</Button>
						<Button
							onClick={confirmLevels}
							size="small"
							variant="contained"
							color="primary"
							disabled={levelRows.length === 0}>
							Save Levels
						</Button>
					</Stack>
				</Box>
			</Modal>

			{/* Delete modal */}
			<Modal open={deleteOpen} onClose={() => setDeleteOpen(false)}>
				<Box sx={modalStyle}>
					<Typography
						variant="h6"
						sx={{
							color: "#263238",
							mb: 2,
							display: "flex",
							alignItems: "center",
							gap: 1,
						}}>
						<DeleteOutlineIcon sx={{ color: "#D32F2F" }} /> Delete Items
					</Typography>
					{deleteErrorMessage && (
						<Alert
							severity="error"
							sx={{ mb: 2 }}
							onClose={() => setDeleteErrorMessage(null)}>
							{deleteErrorMessage}
						</Alert>
					)}
					{deleteRows.length > 0 ? (
						<>
							<Alert severity="warning" sx={{ mb: 2 }}>
								This will permanently remove {deleteRows.length} item
								{deleteRows.length > 1 ? "s" : ""} from inventory. This action
								cannot be undone and the item(s) will NOT be archived to
								History.
							</Alert>
							<DataGrid
								rows={deleteRows}
								columns={summaryColumns}
								autoHeight
								hideFooter
								disableRowSelectionOnClick
								sx={{ border: "1px solid #E0E8E7", fontSize: 13 }}
							/>
						</>
					) : (
						<Typography sx={{ color: "#90A4AE", py: 2 }}>
							No items selected
						</Typography>
					)}
					<Stack
						direction="row"
						spacing={1.5}
						sx={{ mt: 2, justifyContent: "flex-end" }}>
						<Button
							onClick={() => setDeleteOpen(false)}
							size="small"
							color="secondary">
							Cancel
						</Button>
						<Button
							onClick={confirmDelete}
							size="small"
							variant="contained"
							color="error"
							disabled={deleteRows.length === 0}
							startIcon={<DeleteOutlineIcon sx={{ fontSize: 16 }} />}>
							Confirm Delete
						</Button>
					</Stack>
				</Box>
			</Modal>

			{/* Create modal */}
			<Modal open={createOpen} onClose={handleCreateClose}>
				<Box sx={modalStyle}>
					<Typography
						variant="h6"
						sx={{
							color: "#263238",
							mb: 2,
							display: "flex",
							alignItems: "center",
							gap: 1,
						}}>
						<AddCircleOutlineIcon sx={{ color: "#522D80" }} /> Create New Entry
					</Typography>
					{createErrorMessage && (
						<Alert
							severity="error"
							sx={{ mb: 2 }}
							onClose={() => setCreateErrorMessage(null)}>
							{createErrorMessage}
						</Alert>
					)}
					<Stack spacing={2}>
						{createStep === "confirm" && (
							<Alert severity="info">
								Please review the new entry below before confirming.
							</Alert>
						)}
						<fieldset
							disabled={createStep === "confirm"}
							style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0 }}>
							<Stack spacing={2}>
								<TextField
									label="Product Name"
									value={newEntry.productName}
									onChange={(e) =>
										setNewEntry({ ...newEntry, productName: e.target.value })
									}
									fullWidth
									required
									size="small"
								/>
								<Stack direction="row" spacing={2}>
									<TextField
										select
										label="Category"
										value={newEntry.category}
										onChange={(e) =>
											setNewEntry({ ...newEntry, category: e.target.value })
										}
										fullWidth
										required
										size="small">
										{CATEGORIES.map((c) => (
											<MenuItem key={c} value={c}>
												{c}
											</MenuItem>
										))}
									</TextField>
									<TextField
										label="Supplier"
										value={newEntry.supplier}
										onChange={(e) =>
											setNewEntry({ ...newEntry, supplier: e.target.value })
										}
										fullWidth
										required
										size="small"
									/>
								</Stack>
								<Stack direction="row" spacing={2}>
									<TextField
										label="Lot Number"
										value={newEntry.lotNumber}
										onChange={(e) =>
											setNewEntry({ ...newEntry, lotNumber: e.target.value })
										}
										fullWidth
										size="small"
										helperText="Leave blank if none"
									/>
									<TextField
										label="Ref #"
										value={newEntry.refNumber}
										onChange={(e) =>
											setNewEntry({ ...newEntry, refNumber: e.target.value })
										}
										fullWidth
										size="small"
										helperText="Supplier catalog number"
									/>
								</Stack>

								<Divider textAlign="left" sx={{ fontSize: 12, color: "#90A4AE" }}>
									Expiry
								</Divider>
								<Stack direction="row" spacing={2} alignItems="center">
									<TextField
										label="Expiry Date"
										type="date"
										value={newEntry.expiryDate}
										onChange={(e) =>
											setNewEntry({ ...newEntry, expiryDate: e.target.value })
										}
										fullWidth
										size="small"
										disabled={newEntry.noExpiry}
										InputLabelProps={{ shrink: true }}
									/>
									<FormControlLabel
										control={
											<Checkbox
												checked={newEntry.noExpiry}
												onChange={(e) =>
													setNewEntry({
														...newEntry,
														noExpiry: e.target.checked,
														expiryDate: e.target.checked
															? ""
															: newEntry.expiryDate,
													})
												}
												size="small"
											/>
										}
										label="Does not expire"
										sx={{
											"& .MuiTypography-root": { fontSize: 13 },
											whiteSpace: "nowrap",
										}}
									/>
								</Stack>

								<Divider textAlign="left" sx={{ fontSize: 12, color: "#90A4AE" }}>
									Stock
								</Divider>
								<Stack direction="row" spacing={2}>
									<TextField
										select
										label="Count By"
										value={newEntry.countBy}
										onChange={(e) =>
											setNewEntry({
												...newEntry,
												countBy: e.target.value,
												quantityUnit:
													e.target.value === "level" ? "" : e.target.value,
												parMode:
													e.target.value === "level" ? "level" : newEntry.parMode,
											})
										}
										fullWidth
										required
										size="small"
										helperText={
											levelTracked
												? "Tracked by eye, not counted"
												: "How this item is counted"
										}>
										{COUNT_BY.map((c) => (
											<MenuItem key={c} value={c}>
												{c.charAt(0).toUpperCase() + c.slice(1)}
											</MenuItem>
										))}
									</TextField>
									{levelTracked ? (
										<TextField
											select
											label="Stock Level"
											value={newEntry.stockLevel}
											onChange={(e) =>
												setNewEntry({ ...newEntry, stockLevel: e.target.value })
											}
											fullWidth
											required
											size="small">
											{STOCK_LEVELS.map((l) => (
												<MenuItem key={l} value={l}>
													{l.charAt(0).toUpperCase() + l.slice(1)}
												</MenuItem>
											))}
										</TextField>
									) : (
										<>
											<TextField
												label="Quantity"
												type="number"
												value={newEntry.quantity}
												onChange={(e) =>
													setNewEntry({ ...newEntry, quantity: e.target.value })
												}
												fullWidth
												required
												size="small"
											/>
											<TextField
												select
												label="Stocked As"
												value={newEntry.quantityUnit || newEntry.countBy}
												onChange={(e) =>
													setNewEntry({
														...newEntry,
														quantityUnit: e.target.value,
													})
												}
												fullWidth
												size="small"
												helperText="e.g. counted individually but stocked in boxes">
												{COUNT_UNITS.map((u) => (
													<MenuItem key={u} value={u}>
														{u.charAt(0).toUpperCase() + u.slice(1)}
													</MenuItem>
												))}
											</TextField>
										</>
									)}
								</Stack>

								<Divider textAlign="left" sx={{ fontSize: 12, color: "#90A4AE" }}>
									Reorder Trigger
								</Divider>
								<Stack direction="row" spacing={2}>
									<TextField
										select
										label="Par Mode"
										value={newEntry.parMode}
										onChange={(e) =>
											setNewEntry({ ...newEntry, parMode: e.target.value })
										}
										fullWidth
										size="small">
										{PAR_MODES.map((m) => (
											<MenuItem key={m} value={m}>
												{m === "none"
													? "No reorder"
													: m === "count"
														? "By quantity"
														: "By level"}
											</MenuItem>
										))}
									</TextField>
									{newEntry.parMode === "count" && (
										<>
											<TextField
												label="Par Quantity"
												type="number"
												value={newEntry.parQuantity}
												onChange={(e) =>
													setNewEntry({
														...newEntry,
														parQuantity: e.target.value,
													})
												}
												fullWidth
												required
												size="small"
											/>
											<TextField
												select
												label="Par Unit"
												value={
													newEntry.parUnit ||
													newEntry.quantityUnit ||
													newEntry.countBy
												}
												onChange={(e) =>
													setNewEntry({ ...newEntry, parUnit: e.target.value })
												}
												fullWidth
												size="small">
												{COUNT_UNITS.map((u) => (
													<MenuItem key={u} value={u}>
														{u.charAt(0).toUpperCase() + u.slice(1)}
													</MenuItem>
												))}
											</TextField>
										</>
									)}
									{newEntry.parMode === "level" && (
										<TextField
											select
											label="Par Level"
											value={newEntry.parLevel}
											onChange={(e) =>
												setNewEntry({ ...newEntry, parLevel: e.target.value })
											}
											fullWidth
											required
											size="small"
											helperText="Flag when stock reaches this level">
											{STOCK_LEVELS.map((l) => (
												<MenuItem key={l} value={l}>
													{l.charAt(0).toUpperCase() + l.slice(1)}
												</MenuItem>
											))}
										</TextField>
									)}
								</Stack>

								<Divider textAlign="left" sx={{ fontSize: 12, color: "#90A4AE" }}>
									Receiving
								</Divider>
								<Stack direction="row" spacing={2} alignItems="center">
									<TextField
										label="Location"
										value={newEntry.location}
										onChange={(e) =>
											setNewEntry({ ...newEntry, location: e.target.value })
										}
										fullWidth
										required
										size="small"
									/>
									<TextField
										label="Received By"
										value={newEntry.receivedBy}
										onChange={(e) =>
											setNewEntry({ ...newEntry, receivedBy: e.target.value })
										}
										fullWidth
										required
										size="small"
									/>
									<FormControlLabel
										control={
											<Checkbox
												checked={newEntry.cliaa}
												onChange={(e) =>
													setNewEntry({ ...newEntry, cliaa: e.target.checked })
												}
												size="small"
											/>
										}
										label="CLIA"
										sx={{
											"& .MuiTypography-root": { fontSize: 13 },
											whiteSpace: "nowrap",
										}}
									/>
								</Stack>
							</Stack>
						</fieldset>
						<Divider />
						<Stack
							direction="row"
							spacing={1.5}
							sx={{ justifyContent: "flex-end" }}>
							{createStep === "form" ? (
								<>
									<Button
										onClick={handleCreateClose}
										size="small"
										color="secondary">
										Cancel
									</Button>
									<Button
										onClick={handleCreateReview}
										size="small"
										variant="contained"
										color="primary">
										Review
									</Button>
								</>
							) : (
								<>
									<Button
										onClick={() => setCreateStep("form")}
										size="small"
										color="secondary"
										startIcon={<ArrowBackIcon sx={{ fontSize: 16 }} />}>
										Back
									</Button>
									<Button
										onClick={createNewEntry}
										size="small"
										variant="contained"
										color="primary"
										startIcon={<AddCircleOutlineIcon sx={{ fontSize: 16 }} />}>
										Confirm Create
									</Button>
								</>
							)}
						</Stack>
					</Stack>
				</Box>
			</Modal>

			{/* Main grid */}
			<Box sx={{ flex: 1, px: 2, py: 1.5, overflow: "hidden" }}>
				{loadError && (
					<Alert severity="error" sx={{ mb: 1 }}>
						Could not load inventory: {loadError}
					</Alert>
				)}
				<DataGrid
					rows={visibleRows}
					columns={inventoryColumns}
					loading={loading}
					checkboxSelection
					keepNonExistentRowsSelected
					rowSelectionModel={rowSelectionModel}
					onRowSelectionModelChange={setRowSelectionModel}
					density="compact"
					initialState={{
						pagination: { paginationModel: { pageSize: 50 } },
					}}
					pageSizeOptions={[25, 50, 100]}
					sx={gridSx}
				/>
			</Box>

			<Snackbar
				open={snackbar.open}
				autoHideDuration={6000}
				onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
				anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
				<Alert
					severity={snackbar.severity}
					onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
					sx={{ width: "100%" }}>
					{snackbar.message}
				</Alert>
			</Snackbar>
		</Box>
	);
}
