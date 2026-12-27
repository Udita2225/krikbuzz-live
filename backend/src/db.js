import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,

  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,

  keepAlive: true,
  keepAliveInitialDelayMillis: 10000
});

// Handle unexpected errors on idle database connections
pool.on("error", (error) => {
  console.error(
    "Unexpected database connection error:",
    error.message
  );
});

export default pool;