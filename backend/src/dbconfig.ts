import "dotenv/config";
import { Pool } from "pg";

const pool = new Pool({
	user: process.env.DB_USER || "postgres",
	host: process.env.DB_HOST || "localhost",
	database: process.env.DB_NAME || "postgres",
	password: process.env.DB_PASSWORD || "admin",
	port: Number(process.env.DB_PORT) || 5432,
});

pool.on("connect", () => {
	console.log("Connected");
});

export default pool;
