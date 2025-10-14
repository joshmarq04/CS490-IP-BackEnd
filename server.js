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

// API route: Landing #1: Top 5 rented films of all time
app.get("/api/top-films", (req, res) => {
    const sql = `
        SELECT f.film_id, f.title, COUNT(r.rental_id) AS rental_count
        FROM film f
        INNER JOIN inventory i ON f.film_id = i.film_id
        INNER JOIN rental r ON i.inventory_id = r.inventory_id
        GROUP BY f.film_id, f.title
        ORDER BY rental_count DESC
        LIMIT 5;
    `;

    db.query(sql, (err, results) => {
        if (err) {
            console.error("Error fetching top films:", err);
            return res.status(500).json({ error: "Database error" });
        }
        res.json(results);
    });
});

// API route: Landing #2: Get film details by ID
app.get("/api/film/:id", (req, res) => {
  const filmId = req.params.id;

  const sql = `
    SELECT 
      f.film_id, 
      f.title, 
      f.description, 
      f.release_year, 
      l.name AS language, 
      f.rating, 
      f.length
    FROM film f
    JOIN language l ON f.language_id = l.language_id
    WHERE f.film_id = ?;
  `;

  db.query(sql, [filmId], (err, results) => {
    if (err) {
      console.error("Error fetching film details:", err);
      return res.status(500).json({ error: "Database error" });
    }
    if (results.length === 0) {
      return res.status(404).json({ error: "Film not found" });
    }
    res.json(results[0]);
  });
});

// API route: Landing #3: Top 5 actors in the store
app.get("/api/top-actors", (req, res) => {
    const sql = `
        SELECT a.actor_id, CONCAT(a.first_name, ' ', a.last_name) AS actor_name,
            COUNT(r.rental_id) AS rental_count
        FROM actor a
        INNER JOIN film_actor fa ON a.actor_id = fa.actor_id
        INNER JOIN film f ON fa.film_id = f.film_id
        INNER JOIN inventory i ON f.film_id = i.film_id
        INNER JOIN rental r ON i.inventory_id = r.inventory_id
        GROUP BY a.actor_id, actor_name
        ORDER BY rental_count DESC
        LIMIT 5;
    `;

    db.query(sql, (err, results) => {
        if (err) {
        console.error("Error fetching top actors:", err);
        return res.status(500).json({ error: "Database error" });
        }
        res.json(results);
    });
});

// API Route: Landing #4: Get actor details + their top 5 rented films
app.get("/api/actor/:id", (req, res) => {
  const actorId = req.params.id;

  const sqlActor = `
    SELECT 
      actor_id, 
      first_name, 
      last_name, 
      CONCAT(first_name, ' ', last_name) AS actor_name,
      DATE_FORMAT(last_update, '%Y-%m-%d') AS last_update
    FROM actor
    WHERE actor_id = ?;
  `;

  const sqlFilms = `
    SELECT f.film_id, f.title, COUNT(r.rental_id) AS rental_count
    FROM film f
    JOIN film_actor fa ON f.film_id = fa.film_id
    JOIN inventory i ON f.film_id = i.film_id
    JOIN rental r ON i.inventory_id = r.inventory_id
    WHERE fa.actor_id = ?
    GROUP BY f.film_id
    ORDER BY rental_count DESC
    LIMIT 5;
  `;

  // Query actor
  db.query(sqlActor, [actorId], (err, actorResults) => {
    if (err) {
      console.error("Error fetching actor:", err);
      return res.status(500).json({ error: "Database error" });
    }

    if (actorResults.length === 0) {
      return res.status(404).json({ error: "Actor not found" });
    }

    const actor = actorResults[0];

    // Query their top 5 films
    db.query(sqlFilms, [actorId], (err, filmResults) => {
      if (err) {
        console.error("Error fetching actor films:", err);
        return res.status(500).json({ error: "Database error" });
      }

      actor.top_films = filmResults;
      res.json(actor);
    });
  });
});

// API route: Films #1: Search by name of film, name of actor, or genre
app.get("/api/films", (req, res) => {
  const { query = "", by = "all" } = req.query;
  const term = `%${query}%`;

  const baseCols = `
    DISTINCT f.film_id, f.title, f.release_year, f.rating
  `;

  let sql = "";
  let params = [];

  if (by === "title") {
    sql = `
      SELECT ${baseCols}
      FROM film f
      WHERE f.title LIKE ?
      ORDER BY f.title ASC
      LIMIT 25
    `;

    params = [term];
  }
  else if (by === "actor") {
    sql = `
      SELECT ${baseCols}
      FROM film f
      JOIN film_actor fa ON f.film_id = fa.film_id
      JOIN actor a ON fa.actor_id = a.actor_id
      WHERE a.first_name LIKE ? OR a.last_name LIKE ? OR CONCAT(a.first_name, ' ', a.last_name) LIKE ?
      ORDER BY f.title ASC
      LIMIT 25
    `;
    params = [term, term, term];
  }
  else if (by === "genre") {
    sql = `
      SELECT ${baseCols}
      FROM film f
      JOIN film_category fc ON f.film_id = fc.film_id
      JOIN category c ON fc.category_id = c.category_id
      WHERE c.name LIKE ?
      ORDER BY f.title ASC
      LIMIT 25
    `;
    params = [term];
  }
  else {
    // search title OR actor OR genre
    sql = `
      SELECT ${baseCols}
      FROM film f
      LEFT JOIN film_actor fa ON f.film_id = fa.film_id
      LEFT JOIN actor a ON fa.actor_id = a.actor_id
      LEFT JOIN film_category fc ON f.film_id = fc.film_id
      LEFT JOIN category c ON fc.category_id = c.category_id
      WHERE f.title LIKE ?
         OR a.first_name LIKE ? OR a.last_name LIKE ? OR CONCAT(a.first_name, ' ', a.last_name) LIKE ?
         OR c.name LIKE ?
      ORDER BY f.title ASC
      LIMIT 25
    `;
    params = [term, term, term, term, term];
  }

  db.query(sql, params, (err, results) => {
    if (err) {
      console.error("Error searching films:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json(results);
  });
});

// API route: Films #3: Rent films to customer
app.post("/api/rent", (req, res) => {
  const { film_id, customer_id } = req.body;
  if (!film_id || !customer_id) {
    return res.status(400).json({ error: "film_id and customer_id are required" });
  }

  // find an available inventory copy for film
  const findInventorySql = `
    SELECT i.inventory_id
    FROM inventory i
    WHERE i.film_id = ?
      AND NOT EXISTS (
        SELECT 1 FROM rental r
        WHERE r.inventory_id = i.inventory_id
          AND r.return_date IS NULL
      )
    LIMIT 1;
  `;

  db.query(findInventorySql, [film_id], (err, invRows) => {
    if (err) {
      console.error("Error checking inventory:", err);
      return res.status(500).json({ error: "Database error" });
    }
    if (invRows.length === 0) {
      return res.status(409).json({ error: "No available copies for this film" });
    }

    const inventory_id = invRows[0].inventory_id;

    // Create the rental
    const insertRentalSql = `
      INSERT INTO rental (rental_date, inventory_id, customer_id, staff_id)
      VALUES (NOW(), ?, ?, 1);
    `;
    db.query(insertRentalSql, [inventory_id, customer_id], (err2, result) => {
      if (err2) {
        console.error("Error creating rental:", err2);
        return res.status(500).json({ error: "Could not create rental (check customer_id exists)" });
      }

      return res.json({
        message: "Rental created",
        rental_id: result.insertId,
        film_id,
        customer_id,
        inventory_id,
      });
    });
  });
});


// API route: Customer #1/2: Customers table with pagination and search (active only)
app.get("/api/customers", (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const pageSize = 5;
  const offset = (page - 1) * pageSize;
  const search = (req.query.search || "").trim();

  let sql = `
    SELECT customer_id, first_name, last_name, email
    FROM customer
    WHERE active = 1
  `;
  const params = [];

  if (search) {
    if (!isNaN(Number(search))) {
      // numeric search → match ID or names
      sql += " AND (customer_id = ? OR first_name LIKE ? OR last_name LIKE ?)";
      params.push(parseInt(search), `%${search}%`, `%${search}%`);
    } else {
      // text search → names only
      sql += " AND (first_name LIKE ? OR last_name LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }
  }

  sql += " ORDER BY customer_id LIMIT ? OFFSET ?";
  params.push(pageSize, offset);

  db.query(sql, params, (err, results) => {
    if (err) {
      console.error("Error fetching customers:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json(results);
  });
});


// API route: Customer #3: Add new customer
app.post("/api/customers", (req, res) => {
  const { first_name, last_name, email } = req.body;

  if (!first_name || !last_name || !email) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const sql = `
    INSERT INTO customer (store_id, first_name, last_name, email, address_id, active)
    VALUES (1, ?, ?, ?, 1, 1)
  `;

  db.query(sql, [first_name, last_name, email], (err, result) => {
    if (err) {
      console.error("Error adding customer:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json({ message: "Customer added successfully", customerId: result.insertId });
  });
});

// API route: Customer #4: Edit customer details
app.put("/api/customers/:id", (req, res) => {
    const { id } = req.params;
    const { first_name, last_name, email } = req.body;

    if (!first_name || !last_name || !email) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    const sql = `
        UPDATE customer
        SET first_name = ?, last_name = ?, email = ?
        WHERE customer_id = ?
    `;

    db.query(sql, [first_name, last_name, email, id], (err, result) => {
        if (err) {
          console.error("Error updating customer:", err);
          return res.status(500).json({ error: "Database error" });
        }
        res.json({ message: "Customer updated successfully" });
    });
});

// API route: Customer #5: Deactivate (soft-delete) a customer
app.delete("/api/customers/:id", (req, res) => {
  const { id } = req.params;

  const sql = "UPDATE customer SET active = 0 WHERE customer_id = ?";

  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Error deactivating customer:", err);
      return res.status(500).json({ error: "Database error" });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Customer not found" });
    }

    // 204 = success, no content
    res.sendStatus(204);
  });
});

// API route: Customer #6: Customer rental history
app.get("/api/customers/:id/details", (req, res) => {
  const { id } = req.params;

  const sql = `
    SELECT 
      c.customer_id, c.first_name, c.last_name, c.email,
      r.rental_id, r.rental_date, r.return_date,
      f.title AS film_title
    FROM customer c
    LEFT JOIN rental r ON c.customer_id = r.customer_id
    LEFT JOIN inventory i ON r.inventory_id = i.inventory_id
    LEFT JOIN film f ON i.film_id = f.film_id
    WHERE c.customer_id = ?
    ORDER BY r.rental_date DESC;
  `;

  db.query(sql, [id], (err, rows) => {
    if (err) {
      console.error("Error fetching customer details:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json(rows);
  });
});

// API route: Customer #7: Check customer returns
app.post("/api/return", (req, res) => {
  const { rental_id } = req.body;
  if (!rental_id) {
    return res.status(400).json({ error: "rental_id is required" });
  }

  const sql = `
    UPDATE rental
    SET return_date = NOW()
    WHERE rental_id = ? AND return_date IS NULL;
  `;

  db.query(sql, [rental_id], (err, result) => {
    if (err) {
      console.error("Error marking return:", err);
      return res.status(500).json({ error: "Database error" });
    }
    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ error: "Rental not found or already returned" });
    }
    res.json({ message: "Rental marked as returned" });
  });
});


// Start server
app.listen(port, () => {
  console.log(`Backend running at http://localhost:${port}`);
});
