import crypto from "node:crypto";
import { promisify } from "node:util";
import cors from "cors";
import express from "express";
import jwt from "jsonwebtoken";
import { MongoClient } from "mongodb";

const {
  MONGODB_URI,
  JWT_SECRET,
  ALLOWED_ORIGIN,
  DB_NAME = "swaad",
  PORT = 3000,
} = process.env;

if (!MONGODB_URI || !JWT_SECRET || JWT_SECRET.length < 16) {
  console.error("MONGODB_URI and JWT_SECRET (16+ characters) environment variables are required.");
  process.exit(1);
}

const scrypt = promisify(crypto.scrypt);
const PIN_RE = /^\d{4,8}$/;
const isStr = (v) => typeof v === "string";
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

const client = new MongoClient(MONGODB_URI);
await client.connect();
const db = client.db(DB_NAME);
const orders = db.collection("orders");
const users = db.collection("users");
const menu = db.collection("menu");
// Orders are stored as one document per day: { _id: "YYYY-MM-DD", date, orders: [] }.
// The old per-order schema had a unique index on `id`; day documents have no `id`, so it would
// reject every day after the first. Drop it if it is still there.
await orders.dropIndex("id_1").catch(() => {});
// Fold any documents written by the previous per-order schema into that format.
const legacyOrders = await orders.find({ id: { $exists: true }, orders: { $exists: false } }).toArray();
if (legacyOrders.length) {
  const byDate = new Map();
  const migratedIds = [];
  for (const order of legacyOrders) {
    if (!isStr(order.date)) continue;
    migratedIds.push(order._id);
    if (!byDate.has(order.date)) byDate.set(order.date, []);
    const { _id, ...orderData } = order;
    byDate.get(order.date).push(orderData);
  }
  for (const [date, dayOrders] of byDate) {
    await orders.updateOne(
      { _id: date },
      [{ $set: { date, orders: { $concatArrays: [{ $ifNull: ["$orders", []] }, { $literal: dayOrders }] } } }],
      { upsert: true }
    );
  }
  if (migratedIds.length) await orders.deleteMany({ _id: { $in: migratedIds } });
}
await users.createIndex({ username: 1 }, { unique: true });

async function hashPin(pin, saltHex = crypto.randomBytes(16).toString("hex")) {
  const key = await scrypt(pin, Buffer.from(saltHex, "hex"), 32);
  return { salt: saltHex, hash: key.toString("hex") };
}

async function pinMatches(user, pin) {
  const { hash } = await hashPin(pin, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(user.hash, "hex"));
}

// Used to keep login timing the same for unknown usernames.
const DUMMY_USER = { salt: crypto.randomBytes(16).toString("hex"), hash: crypto.randomBytes(32).toString("hex") };

if ((await users.countDocuments()) === 0) {
  console.warn("No users exist yet. Add one with: node add-user.js <username> <name> <admin|user> <pin>");
}

const publicUser = (u) => ({
  username: u.username,
  name: u.name || u.username,
  role: u.role === "admin" ? "admin" : "user",
});

const signToken = (u) => jwt.sign({ sub: u.username, tv: u.tokenVersion || 0 }, JWT_SECRET, { expiresIn: "30d" });

// Whitelist fields so client JSON can never inject Mongo operators or extra data.
function cleanOrder(o) {
  if (!o || typeof o !== "object" || !isNum(o.id) || !isStr(o.ts) || !isStr(o.date)) return null;
  if (!Array.isArray(o.items) || !isNum(o.total)) return null;
  const items = [];
  for (const it of o.items) {
    if (!it || !isStr(it.name) || !isNum(it.price) || !isNum(it.qty)) return null;
    items.push({
      id: isNum(it.id) ? it.id : 0,
      name: it.name.slice(0, 120),
      category: isStr(it.category) ? it.category.slice(0, 80) : "",
      price: it.price,
      qty: it.qty,
      veg: Boolean(it.veg),
    });
  }
  return {
    id: o.id,
    no: isNum(o.no) ? o.no : 0,
    ts: o.ts,
    date: o.date,
    items,
    subtotal: isNum(o.subtotal) ? o.subtotal : o.total,
    discount: isNum(o.discount) ? o.discount : 0,
    total: o.total,
    payment: isStr(o.payment) ? o.payment.slice(0, 20) : "Cash",
    note: isStr(o.note) ? o.note.slice(0, 300) : "",
    placedBy: isStr(o.placedBy) ? o.placedBy.slice(0, 60) : "",
  };
}

// Menu items may be edited by hand in Atlas, so coerce loosely and fill gaps.
function cleanMenuItem(m, i) {
  const price = Number(m?.price);
  if (!m || !isStr(m.name) || !m.name.trim() || !Number.isFinite(price) || price < 0) return null;
  const id = Number(m.id);
  return {
    id: Number.isFinite(id) && m.id !== "" && m.id != null ? id : 900000 + i,
    category: isStr(m.category) && m.category.trim() ? m.category.trim().slice(0, 80) : "Other",
    name: m.name.trim().slice(0, 120),
    price,
    veg: m.veg === true || m.veg === "true" || String(m.veg).toLowerCase() === "veg",
  };
}

// Block brute-forcing of short PINs: 5 failures per IP+username locks that pair for 15 minutes.
const attempts = new Map();
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
}, 10 * 60 * 1000).unref();

const app = express();
app.set("trust proxy", 1);
app.use(
  cors({
    origin: ALLOWED_ORIGIN ? ALLOWED_ORIGIN.split(",").map((s) => s.trim()) : true,
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
  })
);
app.use(express.json({ limit: "5mb" }));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.post("/auth/login", async (req, res, next) => {
  try {
    const username = isStr(req.body?.username) ? req.body.username.trim().toLowerCase() : "";
    const pin = isStr(req.body?.pin) ? req.body.pin : "";
    const key = `${req.ip}|${username}`;
    const entry = attempts.get(key);
    if (entry && entry.count >= MAX_FAILS && entry.until > Date.now()) {
      return res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
    }
    const user = await users.findOne({ username });
    const ok = await pinMatches(user || DUMMY_USER, pin);
    if (!user || !ok) {
      const count = (entry && entry.until > Date.now() ? entry.count : 0) + 1;
      attempts.set(key, { count, until: Date.now() + LOCK_MS });
      return res.status(401).json({ error: "Wrong username or PIN" });
    }
    attempts.delete(key);
    res.json({ user: publicUser(user), token: signToken(user) });
  } catch (e) {
    next(e);
  }
});

async function requireAuth(req, res, next) {
  try {
    const header = req.get("authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const user = await users.findOne({ username: payload.sub });
    if (!user || (user.tokenVersion || 0) !== payload.tv) return res.status(401).json({ error: "Unauthorized" });
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

const adminOnly = (req, res, next) =>
  req.user.role === "admin" ? next() : res.status(403).json({ error: "Admin only" });

app.use(requireAuth);

app.get("/auth/me", (req, res) => res.json({ user: publicUser(req.user) }));

app.post("/auth/change-pin", async (req, res, next) => {
  try {
    const { currentPin, newPin } = req.body || {};
    if (!isStr(currentPin) || !isStr(newPin) || !PIN_RE.test(newPin)) {
      return res.status(400).json({ error: "New PIN must be 4-8 digits" });
    }
    if (!(await pinMatches(req.user, currentPin))) return res.status(400).json({ error: "Current PIN is wrong" });
    const { salt, hash } = await hashPin(newPin);
    const tokenVersion = (req.user.tokenVersion || 0) + 1;
    await users.updateOne({ username: req.user.username }, { $set: { salt, hash, tokenVersion } });
    const updated = { ...req.user, tokenVersion };
    res.json({ user: publicUser(updated), token: signToken(updated) });
  } catch (e) {
    next(e);
  }
});

app.get("/menu", async (_req, res, next) => {
  try {
    const docs = await menu.find({}, { projection: { _id: 0 } }).toArray();
    const items = docs
      .map((d, i) => ({ item: cleanMenuItem(d, i), pos: Number.isFinite(Number(d.pos)) ? Number(d.pos) : 1e9 + i }))
      .filter((x) => x.item)
      .sort((a, b) => a.pos - b.pos)
      .map((x) => x.item);
    res.json({ menu: items });
  } catch (e) {
    next(e);
  }
});

app.post("/menu/replace", adminOnly, async (req, res, next) => {
  try {
    const input = Array.isArray(req.body?.menu) ? req.body.menu : null;
    if (!input || input.length > 500) return res.status(400).json({ error: "Invalid menu" });
    const cleaned = input.map(cleanMenuItem);
    if (cleaned.some((m) => !m)) return res.status(400).json({ error: "Invalid menu item" });
    await menu.deleteMany({});
    if (cleaned.length) await menu.insertMany(cleaned.map((m, pos) => ({ ...m, pos })));
    res.json({ saved: cleaned.length });
  } catch (e) {
    next(e);
  }
});

app.get("/orders", async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const filter = {};
    if (isStr(from) || isStr(to)) {
      filter.date = {};
      if (isStr(from)) filter.date.$gte = from;
      if (isStr(to)) filter.date.$lte = to;
    }
    const days = await orders.find(filter, { projection: { _id: 0, orders: 1 } }).sort({ date: 1 }).toArray();
    const list = days.flatMap((day) => day.orders || []).sort((a, b) => a.ts.localeCompare(b.ts));
    res.json({ orders: list });
  } catch (e) {
    next(e);
  }
});

app.post("/orders/bulk", async (req, res, next) => {
  try {
    const input = Array.isArray(req.body?.orders) ? req.body.orders : null;
    if (!input || input.length > 2000) return res.status(400).json({ error: "Invalid orders" });
    const cleaned = input.map(cleanOrder);
    if (cleaned.some((o) => !o)) return res.status(400).json({ error: "Invalid order data" });
    if (cleaned.length) {
      for (const order of cleaned) {
        await orders.updateOne(
          { _id: order.date },
          [{ $set: { date: order.date, orders: { $concatArrays: [
            { $filter: { input: { $ifNull: ["$orders", []] }, as: "existing", cond: { $ne: ["$$existing.id", order.id] } } },
            { $literal: [order] },
          ] } } }],
          { upsert: true }
        );
      }
    }
    res.json({ saved: cleaned.length });
  } catch (e) {
    next(e);
  }
});

app.delete("/orders/:id", adminOnly, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: "Invalid id" });
    const r = await orders.updateMany({ orders: { $elemMatch: { id } } }, { $pull: { orders: { id } } });
    res.json({ deleted: r.modifiedCount });
  } catch (e) {
    next(e);
  }
});

app.delete("/orders", adminOnly, async (req, res, next) => {
  try {
    if (req.query.confirm !== "all") return res.status(400).json({ error: "Pass ?confirm=all" });
    const r = await orders.deleteMany({});
    res.json({ deleted: r.deletedCount });
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

app.listen(PORT, () => console.log(`Swaad API listening on ${PORT}`));
