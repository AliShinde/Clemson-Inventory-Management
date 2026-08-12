import { useEffect, useState } from "react";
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
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ShoppingCartCheckoutIcon from "@mui/icons-material/ShoppingCartCheckout";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import RefreshIcon from "@mui/icons-material/Refresh";
import HistoryIcon from "@mui/icons-material/History";
import AssessmentIcon from "@mui/icons-material/Assessment";

interface RowData {
	id: string;
	ItemNumber?: string;
	LotNumber?: string;
	ProductName?: string;
	ExpiryDate?: Date;
	Quantity?: Number;
	Location?: string;
	"Received By"?: string;
	Supplier?: string;
	CLIAA?: boolean;
	Threshold?: number;
	Category?: string;
	StorageType?: string;
}

interface NewEntryData {
	itemNumber: string;
	lotNumber: string;
	productName: string;
	expiryDate: string;
	quantity: number | string;
	location: string;
	receivedBy: string;
	supplier: string;
	cliaa: boolean;
	threshold: number | string;
	category: string;
	storageType: string;
}

export default function ViewForm() {
	// Get location state for auto-opening create modal
	const location = useLocation();
	const navigate = useNavigate();
	// Data fetching state
	const [data, setData] = useState<RowData[]>([]);

	// 2. State to store the IDs of the selected rows
	const [rowSelectionModel, setRowSelectionModel] =
		useState<GridRowSelectionModel>({
			type: "include",
			ids: new Set<string>(),
		});
	const [selectedRows, setSelectedRows] = useState<RowData[]>([]);
	// Modal open and close state
	const [open, setOpen] = useState(false);
	// Delete confirmation modal state
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [deleteRows, setDeleteRows] = useState<RowData[]>([]);
	const [deleteErrorMessage, setDeleteErrorMessage] = useState<string | null>(
		null,
	);
	// Create entry modal state
	const [createOpen, setCreateOpen] = useState(false);
	const [newEntry, setNewEntry] = useState<NewEntryData>({
		itemNumber: "",
		lotNumber: "",
		productName: "",
		expiryDate: "",
		quantity: "",
		location: "",
		receivedBy: "",
		supplier: "",
		cliaa: false,
		threshold: 5,
		category: "",
		storageType: "",
	});
	// Error alert state
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [createErrorMessage, setCreateErrorMessage] = useState<string | null>(
		null,
	);
	// Search state
	const [searchQuery, setSearchQuery] = useState<string>("");
	const [searchField, setSearchField] = useState<
		"all" | "product" | "lot" | "item"
	>("all");
	// Two-step confirmation state
	const [createStep, setCreateStep] = useState<"form" | "confirm">("form");
	const [checkoutStep, setCheckoutStep] = useState<"edit" | "confirm">("edit");
	// Manual report-run state
	const [reportRunning, setReportRunning] = useState(false);
	const [reportSnackbar, setReportSnackbar] = useState<{
		open: boolean;
		severity: "success" | "error";
		message: string;
	}>({ open: false, severity: "success", message: "" });
	const handleOpen = () => setOpen(true);
	const handleClose = () => {
		setOpen(false);
		setErrorMessage(null);
		setCheckoutStep("edit");
	};
	const handleDeleteOpen = () => {
		const selectedIds =
			rowSelectionModel.type === "include"
				? Array.from(rowSelectionModel.ids)
				: [];
		const rows = data.filter((row) => selectedIds.includes(row.id));
		setDeleteRows(rows);
		setDeleteErrorMessage(null);
		setDeleteOpen(true);
	};
	const handleDeleteClose = () => {
		setDeleteOpen(false);
		setDeleteErrorMessage(null);
	};
	const handleCreateOpen = () => setCreateOpen(true);
	const handleCreateClose = () => {
		setCreateOpen(false);
		setCreateErrorMessage(null);
		setCreateStep("form");
		setNewEntry({
			itemNumber: "",
			lotNumber: "",
			productName: "",
			expiryDate: "",
			quantity: "",
			location: "",
			receivedBy: "",
			supplier: "",
			cliaa: false,
			threshold: 5,
		});
	};

	useEffect(() => {
		fetch("http://localhost:5000/api/inventoryDisplay")
			.then((response) => response.json())
			.then((json) => setData(json.items ?? []))
			.catch(() => setData([]));
	}, []);

	// Auto-open create modal if navigated from MainPage with openCreate state
	useEffect(() => {
		if (location.state?.openCreate) {
			setCreateOpen(true);
			// Clear the state so it doesn't reopen on refresh
			window.history.replaceState({}, document.title);
		}
	}, [location.state]);

	const cols: GridColDef[] = [
		{ field: "id", headerName: "ID", flex: 1 },
		{ field: "ItemNumber", headerName: "Item #", width: 90 },
		{ field: "LotNumber", headerName: "Lot #", width: 130 },
		{ field: "ProductName", headerName: "Product", flex: 1, minWidth: 150 },
		{
			field: "ExpiryDate",
			headerName: "Expiry",
			width: 110,
			valueFormatter: (value: any) => {
				if (!value) return "";
				return new Date(value).toLocaleDateString();
			},
		},
		{ field: "Quantity", headerName: "Qty", width: 70 },
		{ field: "Location", headerName: "Location", width: 100 },
		{ field: "Received By", headerName: "Received By", width: 120 },
		{ field: "Supplier", headerName: "Supplier", width: 130 },
		{ field: "Category", headerName: "Category", width: 100 },
		{
			field: "CLIAA",
			headerName: "CLIAA",
			width: 70,
			renderCell: (params: any) => (params.value ? "Yes" : "No"),
		},
		{ field: "StorageType", headerName: "Storage Type", width: 120 },
		{ field: "Threshold", headerName: "Threshold", width: 90 },
	];

	const modalCols: GridColDef[] = [
		{ field: "id", headerName: "ID", flex: 1 },
		{ field: "ProductName", headerName: "Product", flex: 1 },
		{ field: "LotNumber", headerName: "Lot #", width: 120 },
		{
			field: "ExpiryDate",
			headerName: "Expiry",
			width: 110,
			valueFormatter: (value: any) => {
				if (!value) return "";
				return new Date(value).toLocaleDateString();
			},
		},
		{
			field: "Quantity",
			headerName: "Checkout Qty",
			width: 120,
			editable: true,
		},
	];

	// Read-only version of modalCols for the checkout confirmation step
	const checkoutConfirmCols: GridColDef[] = [
		{ field: "id", headerName: "ID", flex: 1 },
		{ field: "ProductName", headerName: "Product", flex: 1 },
		{ field: "LotNumber", headerName: "Lot #", width: 120 },
		{
			field: "ExpiryDate",
			headerName: "Expiry",
			width: 110,
			valueFormatter: (value: any) => {
				if (!value) return "";
				return new Date(value).toLocaleDateString();
			},
		},
		{ field: "Quantity", headerName: "Checkout Qty", width: 120 },
	];

	const deleteCols: GridColDef[] = [
		{ field: "id", headerName: "ID", flex: 1 },
		{ field: "ProductName", headerName: "Product", flex: 1 },
		{ field: "LotNumber", headerName: "Lot #", width: 120 },
		{
			field: "ExpiryDate",
			headerName: "Expiry",
			width: 110,
			valueFormatter: (value: any) => {
				if (!value) return "";
				return new Date(value).toLocaleDateString();
			},
		},
		{ field: "Quantity", headerName: "Qty", width: 80 },
	];

	const combinedClick = () => {
		handleSelection();
		handleOpen();
	};
	const handleSelection = () => {
		// 3. Filter the original data using the selected IDs
		const selectedIds =
			rowSelectionModel.type === "include"
				? Array.from(rowSelectionModel.ids)
				: [];
		const selectedRowsData = data
			.filter((row) => selectedIds.includes(row.id))
			.map((row) => ({
				...row,
				Quantity: 0,
			}));
		setSelectedRows(selectedRowsData);
	};

	const updateCheckOut = async (newRows: RowData[]) => {
		const checkOutItems = newRows.map((row) => ({
			lotNumber: row.LotNumber,
			expiryDate: row.ExpiryDate,
			checkOutQty: row.Quantity,
		}));
		try {
			setErrorMessage(null);
			const response = await fetch(
				"http://localhost:5000/api/inventoryUpdate",
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ items: checkOutItems }),
				},
			);
			if (!response.ok) {
				const errorData = await response.json();
				const message = errorData.error || "Failed to update";
				setErrorMessage(message);
				// Return to editable grid and reset all quantities to 0
				setCheckoutStep("edit");
				setSelectedRows((prev) =>
					prev.map((row) => ({
						...row,
						Quantity: 0,
					})),
				);
				return;
			}
			// Refresh main page and close modal
			const updatedRes = await fetch(
				"http://localhost:5000/api/inventoryDisplay",
			);
			const json = await updatedRes.json();
			setData(json.items ?? []);
			handleClose();
		} catch (e) {
			const message =
				e instanceof Error ? e.message : "Error occurred in update";
			setErrorMessage(message);
			// Return to editable grid and reset all quantities to 0
			setCheckoutStep("edit");
			setSelectedRows((prev) =>
				prev.map((row) => ({
					...row,
					Quantity: 0,
				})),
			);
		}
	};

	const handleCheckoutReview = () => {
		const total = selectedRows.reduce(
			(sum, row) => sum + Number(row.Quantity || 0),
			0,
		);
		if (total <= 0) {
			setErrorMessage("Enter a checkout quantity for at least one item");
			return;
		}
		setErrorMessage(null);
		setCheckoutStep("confirm");
	};

	const confirmDelete = async () => {
		const deleteItems = deleteRows.map((row) => ({
			lotNumber: row.LotNumber,
			expiryDate: row.ExpiryDate,
		}));
		try {
			setDeleteErrorMessage(null);
			const response = await fetch(
				"http://localhost:5000/api/inventoryDelete",
				{
					method: "DELETE",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ items: deleteItems }),
				},
			);
			if (!response.ok) {
				const errorData = await response.json();
				const message = errorData.error || "Failed to delete";
				setDeleteErrorMessage(message);
				return;
			}
			// Clear selection, refresh main page, and close modal
			setRowSelectionModel({ type: "include", ids: new Set<string>() });
			const updatedRes = await fetch(
				"http://localhost:5000/api/inventoryDisplay",
			);
			const json = await updatedRes.json();
			setData(json.items ?? []);
			handleDeleteClose();
		} catch (e) {
			const message =
				e instanceof Error ? e.message : "Error occurred in delete";
			setDeleteErrorMessage(message);
		}
	};

	const validateNewEntry = (): string | null => {
		if (
			!newEntry.itemNumber ||
			!newEntry.lotNumber ||
			!newEntry.productName ||
			!newEntry.expiryDate ||
			newEntry.quantity === "" ||
			!newEntry.location ||
			!newEntry.receivedBy ||
			!newEntry.supplier
		) {
			return "All fields are required";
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
		try {
			setCreateErrorMessage(null);

			// Validate fields (defensive; review step already validates)
			const err = validateNewEntry();
			if (err) {
				setCreateErrorMessage(err);
				setCreateStep("form");
				return;
			}

			const response = await fetch(
				"http://localhost:5000/api/inventoryCreate",
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						itemNumber: newEntry.itemNumber,
						lotNumber: newEntry.lotNumber,
						productName: newEntry.productName,
						expiryDate: newEntry.expiryDate,
						quantity: Number(newEntry.quantity),
						location: newEntry.location,
						receivedBy: newEntry.receivedBy,
						supplier: newEntry.supplier,
						cliaa: newEntry.cliaa,
						threshold: Number(newEntry.threshold) || 5,
						category: newEntry.category,
						storageType: newEntry.storageType,
					}),
				},
			);

			if (!response.ok) {
				const errorData = await response.json();
				const message = errorData.error || "Failed to create item";
				setCreateErrorMessage(message);
				setCreateStep("form");
				return;
			}

			// Refresh main page and close modal
			const updatedRes = await fetch(
				"http://localhost:5000/api/inventoryDisplay",
			);
			const json = await updatedRes.json();
			setData(json.items ?? []);
			handleCreateClose();
		} catch (e) {
			const message =
				e instanceof Error
					? e.message
					: "Error occurred while creating item";
			setCreateErrorMessage(message);
			setCreateStep("form");
		}
	};

	const style = {
		position: "absolute",
		top: "50%",
		left: "50%",
		transform: "translate(-50%, -50%)",
		width: "90%",
		maxWidth: 560,
		maxHeight: "80vh",
		overflow: "auto",
		bgcolor: "background.paper",
		border: "none",
		borderRadius: 2,
		boxShadow: "0 8px 30px rgba(0, 77, 64, 0.15)",
		p: 3,
	};

	const refreshData = async () => {
		const res = await fetch("http://localhost:5000/api/inventoryDisplay");
		const json = await res.json();
		setData(json.items ?? []);
	};

	// Manually trigger the daily alert-report job (in case the scheduled run
	// was missed). Runs the same server-side logic the scheduler uses.
	const runReport = async () => {
		try {
			setReportRunning(true);
			const response = await fetch(
				"http://localhost:5000/api/runReport",
				{ method: "POST" },
			);
			const json = await response.json();
			if (!response.ok) {
				throw new Error(json.error || "Failed to run report");
			}
			setReportSnackbar({
				open: true,
				severity: "success",
				message: json.message || "Report run complete.",
			});
		} catch (e) {
			setReportSnackbar({
				open: true,
				severity: "error",
				message:
					e instanceof Error
						? e.message
						: "Error occurred while running report",
			});
		} finally {
			setReportRunning(false);
		}
	};

	const matchesSearch = (row: RowData) => {
		const q = searchQuery.toLowerCase().trim();
		if (!q) return true;
		const inField = (v?: string) => (v ?? "").toLowerCase().includes(q);
		switch (searchField) {
			case "product":
				return inField(row.ProductName);
			case "lot":
				return inField(row.LotNumber);
			case "item":
				return inField(row.ItemNumber);
			default:
				return (
					inField(row.ProductName) ||
					inField(row.LotNumber) ||
					inField(row.ItemNumber)
				);
		}
	};

	return (
		<Box
			sx={{
				display: "flex",
				flexDirection: "column",
				height: "calc(100vh - 48px)",
			}}>
			{/* Compact Toolbar */}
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
				<Divider
					orientation="vertical"
					flexItem
					sx={{ mx: 0.5 }}
				/>
				<Button
					onClick={handleCreateOpen}
					size="small"
					variant="contained"
					color="primary"
					startIcon={<AddCircleOutlineIcon sx={{ fontSize: 16 }} />}>
					Create
				</Button>
				<Button
					onClick={combinedClick}
					size="small"
					variant="outlined"
					color="primary"
					startIcon={
						<ShoppingCartCheckoutIcon sx={{ fontSize: 16 }} />
					}>
					Check Out
				</Button>
				<Button
					onClick={handleDeleteOpen}
					size="small"
					variant="outlined"
					color="error"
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
				<TextField
					select
					label="Search by"
					size="small"
					value={searchField}
					onChange={(e) =>
						setSearchField(
							e.target.value as
								| "all"
								| "product"
								| "lot"
								| "item",
						)
					}
					sx={{
						ml: "auto",
						minWidth: 130,
						"& .MuiOutlinedInput-root": {
							height: 34,
							fontSize: 13,
						},
					}}>
					<MenuItem value="all">All</MenuItem>
					<MenuItem value="product">Product</MenuItem>
					<MenuItem value="lot">Lot #</MenuItem>
					<MenuItem value="item">Item #</MenuItem>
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
								<SearchIcon
									sx={{ color: "#90A4AE", fontSize: 18 }}
								/>
							</InputAdornment>
						),
					}}
					sx={{
						minWidth: 220,
						"& .MuiOutlinedInput-root": {
							height: 34,
							fontSize: 13,
						},
					}}
				/>
			</Paper>
			{/* Checkout Modal */}
			<Modal
				open={open}
				onClose={handleClose}>
				<Box sx={style}>
					<Typography
						variant="h6"
						sx={{
							color: "#263238",
							mb: 2,
							display: "flex",
							alignItems: "center",
							gap: 1,
						}}>
						<ShoppingCartCheckoutIcon sx={{ color: "#522D80" }} />{" "}
						Check Out
					</Typography>
					{errorMessage && (
						<Alert
							severity="error"
							sx={{ mb: 2 }}
							onClose={() => setErrorMessage(null)}>
							{errorMessage}
						</Alert>
					)}
					{selectedRows.length > 0 ? (
						checkoutStep === "edit" ? (
							<DataGrid
								rows={selectedRows}
								columns={modalCols}
								autoHeight
								hideFooter
								columnVisibilityModel={{ id: false }}
								processRowUpdate={(newRow) => {
									setSelectedRows((prev) =>
										prev.map((row) =>
											row.id === newRow.id ? newRow : row,
										),
									);
									return newRow;
								}}
								sx={{
									border: "1px solid #E0E8E7",
									fontSize: 13,
								}}
							/>
						) : (
							<>
								<Alert
									severity="info"
									sx={{ mb: 2 }}>
									Please review the checkout details below
									before confirming.
								</Alert>
								<DataGrid
									rows={selectedRows}
									columns={checkoutConfirmCols}
									autoHeight
									hideFooter
									columnVisibilityModel={{ id: false }}
									sx={{
										border: "1px solid #E0E8E7",
										fontSize: 13,
									}}
								/>
							</>
						)
					) : (
						<Typography sx={{ color: "#90A4AE", py: 2 }}>
							No items selected
						</Typography>
					)}
					<Stack
						direction="row"
						spacing={1.5}
						sx={{ mt: 2, justifyContent: "flex-end" }}>
						{checkoutStep === "edit" ? (
							<>
								<Button
									onClick={handleClose}
									size="small"
									color="secondary">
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
									startIcon={
										<ArrowBackIcon sx={{ fontSize: 16 }} />
									}>
									Back
								</Button>
								<Button
									onClick={() => updateCheckOut(selectedRows)}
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
			{/* Delete Confirmation Modal */}
			<Modal
				open={deleteOpen}
				onClose={handleDeleteClose}>
				<Box sx={style}>
					<Typography
						variant="h6"
						sx={{
							color: "#263238",
							mb: 2,
							display: "flex",
							alignItems: "center",
							gap: 1,
						}}>
						<DeleteOutlineIcon sx={{ color: "#D32F2F" }} /> Delete
						Items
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
							<Alert
								severity="warning"
								sx={{ mb: 2 }}>
								This will permanently remove{" "}
								{deleteRows.length} item
								{deleteRows.length > 1 ? "s" : ""} from
								inventory. This action cannot be undone and the
								item(s) will NOT be archived to History.
							</Alert>
							<DataGrid
								rows={deleteRows}
								columns={deleteCols}
								autoHeight
								hideFooter
								columnVisibilityModel={{ id: false }}
								sx={{
									border: "1px solid #E0E8E7",
									fontSize: 13,
								}}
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
							onClick={handleDeleteClose}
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
							startIcon={
								<DeleteOutlineIcon sx={{ fontSize: 16 }} />
							}>
							Confirm Delete
						</Button>
					</Stack>
				</Box>
			</Modal>
			{/* Create Entry Modal */}
			<Modal
				open={createOpen}
				onClose={handleCreateClose}>
				<Box sx={style}>
					<Typography
						variant="h6"
						sx={{
							color: "#263238",
							mb: 2,
							display: "flex",
							alignItems: "center",
							gap: 1,
						}}>
						<AddCircleOutlineIcon sx={{ color: "#522D80" }} />{" "}
						Create New Entry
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
								Please review the new entry below before
								confirming.
							</Alert>
						)}
						<fieldset
							disabled={createStep === "confirm"}
							style={{
								border: 0,
								padding: 0,
								margin: 0,
								minInlineSize: 0,
							}}>
							<Stack spacing={2}>
						<Stack
							direction="row"
							spacing={2}>
							<TextField
								label="Item Number"
								value={newEntry.itemNumber}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										itemNumber: e.target.value,
									})
								}
								fullWidth
								required
								size="small"
							/>
							<TextField
								label="Lot Number"
								value={newEntry.lotNumber}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										lotNumber: e.target.value,
									})
								}
								fullWidth
								required
								size="small"
							/>
						</Stack>
						<TextField
							label="Product Name"
							value={newEntry.productName}
							onChange={(e) =>
								setNewEntry({
									...newEntry,
									productName: e.target.value,
								})
							}
							fullWidth
							required
							size="small"
						/>
						<Stack
							direction="row"
							spacing={2}>
							<TextField
								label="Expiry Date"
								type="date"
								value={newEntry.expiryDate}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										expiryDate: e.target.value,
									})
								}
								fullWidth
								required
								size="small"
								InputLabelProps={{ shrink: true }}
							/>
							<TextField
								label="Quantity"
								type="number"
								value={newEntry.quantity}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										quantity: e.target.value,
									})
								}
								fullWidth
								required
								size="small"
							/>
						</Stack>
						<Stack
							direction="row"
							spacing={2}>
							<TextField
								label="Location"
								value={newEntry.location}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										location: e.target.value,
									})
								}
								fullWidth
								required
								size="small"
							/>
							<TextField
								label="Supplier"
								value={newEntry.supplier}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										supplier: e.target.value,
									})
								}
								fullWidth
								required
								size="small"
							/>
						</Stack>
						<Stack
							direction="row"
							spacing={2}>
							<TextField
								label="Received By"
								value={newEntry.receivedBy}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										receivedBy: e.target.value,
									})
								}
								fullWidth
								required
								size="small"
							/>
							<TextField
								select
								label="Storage Type"
								value={newEntry.storageType}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										storageType: e.target.value,
									})
								}
								fullWidth
								size="small">
								<MenuItem value="">—</MenuItem>
								<MenuItem value="Box">Box</MenuItem>
								<MenuItem value="Individual">
									Individual
								</MenuItem>
							</TextField>
							<TextField
								label="Threshold"
								type="number"
								value={newEntry.threshold}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										threshold: e.target.value,
									})
								}
								fullWidth
								size="small"
							/>
						</Stack>
						<Stack
							direction="row"
							spacing={2}
							alignItems="center">
							<TextField
								select
								label="Category"
								value={newEntry.category}
								onChange={(e) =>
									setNewEntry({
										...newEntry,
										category: e.target.value,
									})
								}
								fullWidth
								size="small">
								<MenuItem value="">—</MenuItem>
								<MenuItem value="Mobile">Mobile</MenuItem>
								<MenuItem value="Clinic">Clinic</MenuItem>
							</TextField>
							<FormControlLabel
								control={
									<Checkbox
										checked={newEntry.cliaa}
										onChange={(e) =>
											setNewEntry({
												...newEntry,
												cliaa: e.target.checked,
											})
										}
										size="small"
									/>
								}
								label="CLIAA Certified"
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
										startIcon={
											<ArrowBackIcon
												sx={{ fontSize: 16 }}
											/>
										}>
										Back
									</Button>
									<Button
										onClick={createNewEntry}
										size="small"
										variant="contained"
										color="primary"
										startIcon={
											<AddCircleOutlineIcon
												sx={{ fontSize: 16 }}
											/>
										}>
										Confirm Create
									</Button>
								</>
							)}
						</Stack>
					</Stack>
				</Box>
			</Modal>
			{/* Data Grid - maximized */}
			<Box sx={{ flex: 1, px: 2, py: 1.5, overflow: "hidden" }}>
				<DataGrid
					rows={data.filter(matchesSearch)}
					columns={cols}
					checkboxSelection
					keepNonExistentRowsSelected
					rowSelectionModel={rowSelectionModel}
					onRowSelectionModelChange={(newModel) =>
						setRowSelectionModel(newModel)
					}
					columnVisibilityModel={{ id: false }}
					density="compact"
					sx={{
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
						"& .MuiDataGrid-row:nth-of-type(even)": {
							backgroundColor: "#FAFCFC",
						},
						"& .MuiDataGrid-row:hover": {
							backgroundColor: "#EDE7F6",
						},
						"& .MuiDataGrid-row.Mui-selected": {
							backgroundColor: "#D1C4E9",
							"&:hover": {
								backgroundColor: "#B39DDB",
							},
						},
						"& .MuiDataGrid-cell:focus": {
							outline: "2px solid #522D80",
						},
						"& .MuiCheckbox-root.Mui-checked": {
							color: "#522D80",
						},
					}}
				/>
			</Box>
			<Snackbar
				open={reportSnackbar.open}
				autoHideDuration={6000}
				onClose={() =>
					setReportSnackbar((prev) => ({ ...prev, open: false }))
				}
				anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
				<Alert
					severity={reportSnackbar.severity}
					onClose={() =>
						setReportSnackbar((prev) => ({ ...prev, open: false }))
					}
					sx={{ width: "100%" }}>
					{reportSnackbar.message}
				</Alert>
			</Snackbar>
		</Box>
	);
}
