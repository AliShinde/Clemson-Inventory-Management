import "dotenv/config";
import path from "path";
import express from "express";
import cors from "cors";
import inventoryRoutes from "./routes/inventoryRoute";
import historyRoutes from "./routes/historyRoute";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api", inventoryRoutes);
app.use("/api", historyRoutes);

// Serve the built React app (repo-root build/) and let client-side routing
// handle non-API paths so deep links survive a refresh.
const buildPath = path.join(__dirname, "..", "..", "build");
app.use(express.static(buildPath));
app.get("*", (_req, res) => {
	res.sendFile(path.join(buildPath, "index.html"));
});

const PORT = Number(process.env.PORT) || 5000;
app.listen(PORT, () => {
	console.log(`Server running on port ${PORT}`);
});
