import pool from "./dbconfig";

async function testConnection() {
	try {
		const result = await pool.query("SELECT NOW()");
		console.log("DB connected");
		process.exit(0);
	} catch (e) {
		console.log(e);
		process.exit(1);
	}
}

testConnection();
