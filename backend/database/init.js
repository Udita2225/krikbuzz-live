import fs from "node:fs/promises";
import pool from "../src/db.js";

async function initializeDatabase() {
  try {
    const schema = await fs.readFile(
      new URL("./schema.sql", import.meta.url),
      "utf8"
    );

    await pool.query(schema);

    console.log("Database initialized successfully!");

    const result = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);

    console.log("Available database tables:");
    console.table(result.rows);

    const matches = await pool.query(
      "SELECT * FROM matches WHERE id = $1",
      ["demo"]
    );

    console.log("Demo match:");
    console.table(matches.rows);

  } catch (error) {
    console.error("Database initialization failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initializeDatabase();