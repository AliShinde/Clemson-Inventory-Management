import express from "express";
import cors from "cors";
import inventoryRoutes from "./routes/inventoryRoute";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api", inventoryRoutes);

app.listen(5000, () => {
	console.log("Server running");
});
