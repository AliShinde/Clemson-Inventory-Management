import { createTheme } from "@mui/material/styles";

// Clemson Purple - University Branding
const purple = "#522D80";
const purpleLight = "#7B5BA3";
const purpleDark = "#3D2160";

const theme = createTheme({
	palette: {
		primary: {
			main: purple,
			light: purpleLight,
			dark: purpleDark,
			contrastText: "#FFFFFF",
		},
		secondary: {
			main: "#546E7A",
			light: "#78909C",
			dark: "#37474F",
			contrastText: "#FFFFFF",
		},
		background: {
			default: "#F5F3F7",
			paper: "#FFFFFF",
		},
		success: {
			main: "#388E3C",
			light: "#66BB6A",
			dark: "#1B5E20",
		},
		error: {
			main: "#D32F2F",
			light: "#EF5350",
			dark: "#C62828",
		},
		warning: {
			main: "#F57C00",
			light: "#FFB74D",
			dark: "#E65100",
		},
		text: {
			primary: "#263238",
			secondary: "#607D8B",
		},
	},
	typography: {
		fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
		fontSize: 14,
		h5: {
			fontWeight: 600,
			letterSpacing: "-0.02em",
		},
		h6: {
			fontWeight: 600,
			letterSpacing: "-0.01em",
		},
		body2: {
			color: "#607D8B",
		},
		button: {
			textTransform: "none",
			fontWeight: 500,
		},
	},
	components: {
		MuiButton: {
			styleOverrides: {
				root: {
					borderRadius: 6,
					padding: "6px 16px",
					fontSize: "13px",
					boxShadow: "none",
					"&:hover": {
						boxShadow: "none",
					},
				},
				sizeSmall: {
					padding: "4px 12px",
					fontSize: "12px",
				},
			},
		},
		MuiTextField: {
			styleOverrides: {
				root: {
					"& .MuiOutlinedInput-root": {
						borderRadius: 6,
						"&:hover fieldset": {
							borderColor: purpleLight,
						},
						"&.Mui-focused fieldset": {
							borderColor: purple,
						},
					},
					"& .MuiInputLabel-root.Mui-focused": {
						color: purple,
					},
				},
			},
		},
		MuiPaper: {
			styleOverrides: {
				root: {
					borderRadius: 8,
				},
			},
		},
		MuiModal: {
			styleOverrides: {
				root: {
					"& .MuiBackdrop-root": {
						backgroundColor: "rgba(82, 45, 128, 0.4)",
					},
				},
			},
		},
		MuiAlert: {
			styleOverrides: {
				root: {
					borderRadius: 6,
				},
			},
		},
		MuiCheckbox: {
			styleOverrides: {
				root: {
					color: "#B0BEC5",
					"&.Mui-checked": {
						color: purple,
					},
				},
			},
		},
	},
});

export default theme;
