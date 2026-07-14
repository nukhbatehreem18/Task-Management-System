import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.join(__dirname, "db.json");
const JWT_SECRET = "taskflow-dev-secret-change-me"; // for local/dev use only

// ---------- tiny JSON "database" ----------
function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    const initial = { users: [], tasks: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
}
function writeDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}
function nextId(prefix, list) {
  return `${prefix}-${String(list.length + 1 + Math.floor(Math.random() * 1000)).padStart(3, "0")}`;
}
function publicUser(u) {
  const { passwordHash, ...rest } = u;
  return rest;
}

// ---------- app setup ----------
const app = express();
app.use(cors());
app.use(express.json());

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.userId = payload.userId;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}
function requireRole(...roles) {
  return (req, res, next) => {
    const db = readDB();
    const user = db.users.find((u) => u.id === req.userId);
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ error: "Not allowed for your role" });
    }
    next();
  };
}

// ---------- auth routes ----------
app.post("/api/auth/register", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({ error: "Name, email, and a password of at least 6 characters are required" });
  }
  const db = readDB();
  if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  // first user to ever register becomes admin; everyone after is a member by default
  const role = db.users.length === 0 ? "admin" : "member";
  const user = {
    id: nextId("u", db.users),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash,
    role,
    initials: name.trim().split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase(),
    color: ["#B4402F", "#1D6E63", "#5B7386", "#C97A1F", "#6B4CA8", "#2E6EA6"][db.users.length % 6],
  };
  db.users.push(user);
  writeDB(db);
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: publicUser(user) });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const db = readDB();
  const user = db.users.find((u) => u.email.toLowerCase() === (email || "").toLowerCase());
  if (!user) return res.status(401).json({ error: "Invalid email or password" });
  const ok = await bcrypt.compare(password || "", user.passwordHash);
  if (!ok) return res.status(401).json({ error: "Invalid email or password" });
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: publicUser(user) });
});

app.get("/api/auth/me", auth, (req, res) => {
  const db = readDB();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ user: publicUser(user) });
});

// ---------- users / team routes ----------
app.get("/api/users", auth, (req, res) => {
  const db = readDB();
  res.json({ users: db.users.map(publicUser) });
});

app.put("/api/users/:id/role", auth, requireRole("admin"), (req, res) => {
  const { role } = req.body;
  if (!["admin", "manager", "member"].includes(role)) return res.status(400).json({ error: "Invalid role" });
  const db = readDB();
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  user.role = role;
  writeDB(db);
  res.json({ user: publicUser(user) });
});

app.delete("/api/users/:id", auth, requireRole("admin"), (req, res) => {
  const db = readDB();
  db.users = db.users.filter((u) => u.id !== req.params.id);
  db.tasks.forEach((t) => { if (t.assigneeId === req.params.id) t.assigneeId = null; });
  writeDB(db);
  res.json({ ok: true });
});

// ---------- task routes ----------
app.get("/api/tasks", auth, (req, res) => {
  const db = readDB();
  res.json({ tasks: db.tasks });
});

app.post("/api/tasks", auth, (req, res) => {
  const db = readDB();
  const { title, desc, status, priority, assigneeId, due } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: "Title is required" });
  const task = {
    id: nextId("TCK", db.tasks),
    title: title.trim(),
    desc: desc?.trim() || "",
    status: status || "backlog",
    priority: priority || "medium",
    assigneeId: assigneeId || null,
    reporterId: req.userId,
    due: due || null,
    comments: [],
  };
  db.tasks.unshift(task);
  writeDB(db);
  res.json({ task });
});

function canEditTask(user, task) {
  if (user.role !== "member") return true;
  return task.assigneeId === user.id || task.reporterId === user.id;
}

app.put("/api/tasks/:id", auth, (req, res) => {
  const db = readDB();
  const user = db.users.find((u) => u.id === req.userId);
  const task = db.tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  if (!canEditTask(user, task)) return res.status(403).json({ error: "You can't edit this task" });
  const { title, desc, status, priority, assigneeId, due } = req.body;
  if (title !== undefined) task.title = title.trim();
  if (desc !== undefined) task.desc = desc.trim();
  if (status !== undefined) task.status = status;
  if (priority !== undefined) task.priority = priority;
  if (due !== undefined) task.due = due;
  if (assigneeId !== undefined && user.role !== "member") task.assigneeId = assigneeId || null;
  writeDB(db);
  res.json({ task });
});

app.delete("/api/tasks/:id", auth, requireRole("admin", "manager"), (req, res) => {
  const db = readDB();
  db.tasks = db.tasks.filter((t) => t.id !== req.params.id);
  writeDB(db);
  res.json({ ok: true });
});

app.post("/api/tasks/:id/comments", auth, (req, res) => {
  const db = readDB();
  const task = db.tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  const { text } = req.body;
  if (!text?.trim()) return res.status(400).json({ error: "Comment text required" });
  const comment = { id: nextId("c", task.comments), userId: req.userId, text: text.trim(), ts: new Date().toISOString() };
  task.comments.push(comment);
  writeDB(db);
  res.json({ comment });
});

const PORT = 4000;
app.listen(PORT, () => console.log(`Taskflow API running on http://localhost:${PORT}`));
