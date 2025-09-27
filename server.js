import express from "express";
import mysql from "mysql2";
import cors from "cors";

const app = express();
const port = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MySQL connection
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "Jo06212004!",
  database: "sakila"
});

db.connect(err => {
  if (err) {
    console.error("Database connection failed:", err);
    return;
  }
  console.log("Connected to MySQL Sakila database");
});

// API route: Customer #1: Get customers with pagination
app.get("/api/customers", (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const pageSize = 5;
  const offset = (page - 1) * pageSize;

  db.query(
    "SELECT customer_id, first_name, last_name, email FROM customer LIMIT ? OFFSET ?",
    [pageSize, offset],
    (err, results) => {
      if (err) {
        console.error("Error fetching customers:", err);
        return res.status(500).json({ error: "Database error" });
      }
      res.json(results);
    }
  );
});

// Start server
app.listen(port, () => {
  console.log(`Backend running at http://localhost:${port}`);
});
