const express = require("express");
const path = require("path");
const fs = require("fs");
const initSqlJs = require("sql.js");

const app = express();
const PORT = process.env.PORT || 3000;
const DB_DIR = path.join(__dirname, "data");
const DB_PATH = path.join(DB_DIR, "tasks.sqlite");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

let db;

function saveDatabase() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function rowsFromStatement(statement) {
  const rows = [];
  while (statement.step()) rows.push(statement.getAsObject());
  statement.free();
  return rows;
}

function getTask(id) {
  const statement = db.prepare("SELECT * FROM tasks WHERE id = ?");
  statement.bind([id]);
  const rows = rowsFromStatement(statement);
  return rows[0] || null;
}

function validTask(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const dueDate = typeof body.dueDate === "string" ? body.dueDate : "";
  const priority = ["low", "medium", "high"].includes(body.priority) ? body.priority : "medium";
  const status = ["pending", "in-progress", "completed"].includes(body.status) ? body.status : "pending";

  if (!title) return { error: "Please enter a task title." };
  if (title.length > 100) return { error: "Title must be 100 characters or fewer." };
  if (description.length > 1000) return { error: "Description must be 1,000 characters or fewer." };
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { error: "Please provide a valid due date." };

  return { value: { title, description, dueDate: dueDate || null, priority, status } };
}

app.get("/api/tasks", (req, res) => {
  const statement = db.prepare(`
    SELECT * FROM tasks
    ORDER BY
      CASE status WHEN 'pending' THEN 0 WHEN 'in-progress' THEN 1 ELSE 2 END,
      CASE WHEN due_date IS NULL THEN 1 ELSE 0 END,
      due_date ASC,
      created_at DESC
  `);
  res.json(rowsFromStatement(statement));
});

app.post("/api/tasks", (req, res) => {
  const result = validTask(req.body);
  if (result.error) return res.status(400).json({ error: result.error });

  const task = result.value;
  const now = new Date().toISOString();
  const statement = db.prepare(`
    INSERT INTO tasks (title, description, due_date, priority, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  statement.run([task.title, task.description, task.dueDate, task.priority, task.status, now, now]);
  statement.free();
  saveDatabase();
  res.status(201).json(getTask(db.exec("SELECT last_insert_rowid() AS id")[0].values[0][0]));
});

app.put("/api/tasks/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || !getTask(id)) {
    return res.status(404).json({ error: "Task not found." });
  }
  const result = validTask(req.body);
  if (result.error) return res.status(400).json({ error: result.error });

  const task = result.value;
  const statement = db.prepare(`
    UPDATE tasks
    SET title = ?, description = ?, due_date = ?, priority = ?, status = ?, updated_at = ?
    WHERE id = ?
  `);
  statement.run([task.title, task.description, task.dueDate, task.priority, task.status, new Date().toISOString(), id]);
  statement.free();
  saveDatabase();
  res.json(getTask(id));
});

app.delete("/api/tasks/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || !getTask(id)) {
    return res.status(404).json({ error: "Task not found." });
  }
  const statement = db.prepare("DELETE FROM tasks WHERE id = ?");
  statement.run([id]);
  statement.free();
  saveDatabase();
  res.json({ message: "Task deleted successfully." });
});

app.get("/api/health", (req, res) => res.json({ status: "ok", database: "SQLite" }));

async function start() {
  fs.mkdirSync(DB_DIR, { recursive: true });
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(new Uint8Array(fs.readFileSync(DB_PATH)));
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      due_date TEXT,
      priority TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
  saveDatabase();

  app.listen(PORT, () => {
    console.log(`Daymark is running at http://localhost:${PORT}`);
    console.log(`SQLite database: ${DB_PATH}`);
  });
}

start().catch((error) => {
  console.error("Unable to start the application:", error);
  process.exit(1);
});
