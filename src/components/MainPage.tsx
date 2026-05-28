import { Box, Button, Typography, Paper, Container } from "@mui/material";
import { useNavigate } from "react-router-dom";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import ListAltIcon from "@mui/icons-material/ListAlt";
import HistoryIcon from "@mui/icons-material/History";

export default function MainPage() {
	const navigate = useNavigate();
	const viewForm = () => {
		navigate("/viewForm");
	};
	const createEntry = () => {
		navigate("/viewForm", { state: { openCreate: true } });
	};
	const viewHistory = () => {
		navigate("/history");
	};
	return (
		<Container maxWidth="xs">
			<Box
				sx={{
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
					minHeight: "calc(100vh - 80px)",
					gap: 2,
				}}>
				<Paper
					elevation={0}
					sx={{
						p: 4,
						textAlign: "center",
						width: "100%",
						border: "1px solid #E0E8E7",
					}}>
					<Box
						sx={{
							width: 48,
							height: 48,
							borderRadius: "50%",
							backgroundColor: "#EDE7F6",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							mx: "auto",
							mb: 2,
						}}>
						<ListAltIcon sx={{ color: "#522D80", fontSize: 24 }} />
					</Box>
					<Typography
						variant="h6"
						sx={{ color: "#263238", mb: 0.5 }}>
						Inventory Management
					</Typography>
					<Typography
						variant="body2"
						sx={{ color: "#78909C", mb: 3 }}>
						Select an action to get started
					</Typography>

					<Box
						sx={{
							display: "flex",
							flexDirection: "column",
							gap: 1.5,
						}}>
						<Button
							onClick={createEntry}
							variant="contained"
							color="primary"
							startIcon={<AddCircleOutlineIcon />}
							fullWidth
							sx={{ py: 1.2 }}>
							Create New Entry
						</Button>
						<Button
							onClick={viewForm}
							variant="outlined"
							color="primary"
							startIcon={<ListAltIcon />}
							fullWidth
							sx={{ py: 1.2 }}>
							View Inventory
						</Button>
						<Button
							onClick={viewHistory}
							variant="outlined"
							color="secondary"
							startIcon={<HistoryIcon />}
							fullWidth
							sx={{ py: 1.2 }}>
							View History
						</Button>
					</Box>
				</Paper>

				<Typography
					variant="caption"
					sx={{ color: "#B0BEC5" }}>
					Clemson Rural Health Clinic © 2026
				</Typography>
			</Box>
		</Container>
	);
}
