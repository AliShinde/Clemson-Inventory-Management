import { AppBar, Toolbar, Typography, Box } from "@mui/material";
import LocalHospitalIcon from "@mui/icons-material/LocalHospital";

export default function Header() {
	return (
		<AppBar
			position="static"
			elevation={0}
			sx={{
				backgroundColor: "#522D80",
				boxShadow: "0 1px 3px rgba(0, 0, 0, 0.12)",
				height: 48,
			}}>
			<Toolbar
				variant="dense"
				sx={{ minHeight: 48 }}>
				<LocalHospitalIcon sx={{ fontSize: 20, mr: 1, opacity: 0.9 }} />
				<Typography
					variant="body1"
					component="div"
					sx={{ fontWeight: 600, fontSize: "0.95rem" }}>
					Clemson Rural Health
				</Typography>
				<Box
					sx={{
						width: "1px",
						height: 20,
						backgroundColor: "rgba(255,255,255,0.3)",
						mx: 1.5,
					}}
				/>
				<Typography
					variant="body2"
					sx={{ color: "inherit", opacity: 0.85, fontSize: "0.8rem" }}>
					Inventory Management
				</Typography>
			</Toolbar>
		</AppBar>
	);
}
