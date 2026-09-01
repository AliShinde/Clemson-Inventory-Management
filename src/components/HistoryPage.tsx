import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import { DataGrid } from "@mui/x-data-grid";
import { Button, Paper, Typography, Divider, Alert, Chip } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import HistoryIcon from "@mui/icons-material/History";

import { api, historyColumns, InventoryRow } from "../inventory.tsx";

export default function HistoryPage() {
	const navigate = useNavigate();
	const [data, setData] = useState<InventoryRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		(async () => {
			try {
				const res = await fetch(api("/api/historyDisplay"));
				if (!res.ok) throw new Error(`Server returned ${res.status}`);
				const json = await res.json();
				// History rows now carry their own uuid, so no synthetic key is
				// needed — the old lot+expiry fallback collided on placeholder lots.
				setData(json.items ?? []);
			} catch (e) {
				setError(e instanceof Error ? e.message : "Failed to load history");
				setData([]);
			} finally {
				setLoading(false);
			}
		})();
	}, []);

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
				<Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
				<HistoryIcon sx={{ color: "#522D80", fontSize: 20 }} />
				<Typography
					variant="subtitle2"
					sx={{ color: "#263238", fontWeight: 600 }}>
					Depleted Items History
				</Typography>
				<Chip
					size="small"
					label={`${data.length} item${data.length === 1 ? "" : "s"}`}
					sx={{ ml: 1, fontSize: 12, backgroundColor: "#EDE7F6" }}
				/>
			</Paper>

			<Box sx={{ flex: 1, px: 2, py: 1.5, overflow: "hidden" }}>
				{error && (
					<Alert severity="error" sx={{ mb: 1 }}>
						Could not load history: {error}
					</Alert>
				)}
				<DataGrid
					rows={data}
					columns={historyColumns}
					loading={loading}
					density="compact"
					disableRowSelectionOnClick
					initialState={{
						pagination: { paginationModel: { pageSize: 50 } },
					}}
					pageSizeOptions={[25, 50, 100]}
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
						"& .MuiDataGrid-row:hover": { backgroundColor: "#EDE7F6" },
						"& .MuiDataGrid-cell:focus": { outline: "none" },
					}}
				/>
			</Box>
		</Box>
	);
}
