import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import { Button, Paper, Typography, Divider } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import HistoryIcon from "@mui/icons-material/History";

interface HistoryRow {
	id: string;
	ItemNumber?: string;
	LotNumber?: string;
	ProductName?: string;
	ExpiryDate?: string;
	Quantity?: number;
	Location?: string;
	"Received By"?: string;
	Supplier?: string;
	CLIAA?: boolean;
	Category?: string;
	StorageType?: string;
	depleted_at?: string;
}

export default function HistoryPage() {
	const navigate = useNavigate();
	const [data, setData] = useState<HistoryRow[]>([]);

	useEffect(() => {
		fetch("http://localhost:5000/api/historyDisplay")
			.then((response) => response.json())
			.then((json) => {
				const rows = (json.items || []).map(
					(item: any, index: number) => ({
						...item,
						id:
							item.id ??
							`${item.LotNumber}-${item.ExpiryDate}-${index}`,
					}),
				);
				setData(rows);
			});
	}, []);

	const cols: GridColDef[] = [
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
		{
			field: "depleted_at",
			headerName: "Depleted At",
			width: 160,
			valueFormatter: (value: any) => {
				if (!value) return "";
				return new Date(value).toLocaleString();
			},
		},
	];

	return (
		<Box
			sx={{
				display: "flex",
				flexDirection: "column",
				height: "calc(100vh - 48px)",
			}}>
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
				}}>
				<Button
					onClick={() => navigate(-1)}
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
				<HistoryIcon sx={{ color: "#522D80", fontSize: 20 }} />
				<Typography
					variant="subtitle2"
					sx={{ color: "#263238", fontWeight: 600 }}>
					Depleted Items History
				</Typography>
			</Paper>

			<Box sx={{ flex: 1, px: 2, py: 1.5, overflow: "hidden" }}>
				<DataGrid
					rows={data}
					columns={cols}
					density="compact"
					disableRowSelectionOnClick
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
						"& .MuiDataGrid-cell:focus": {
							outline: "none",
						},
					}}
				/>
			</Box>
		</Box>
	);
}
