import crypto from "node:crypto";
import cors from "cors";
import express from "express";
import { MongoClient } from "mongodb";

const { MONGODB_URI, API_KEY, ALLOWED_ORIGIN, DB_NAME = "swaad", PORT = 3000 } = process.env;

if (!MONGODB_URI || !API_KEY) {
  console.error("MONGODB_URI and API_KEY environment variables are required.");
  process.exit(1);
}

const client = new MongoClient(MONGODB_URI);
await client.connect();
const orders = client.db(DB_NAME).collection("orders");
await orders.createIndex({ id: 1 }, { unique: true });
await orders.createIndex({ date: 1 });

const isStr = (v) => typeof v === "string";
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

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
  };
}

const sameKey = (given) => {
  const a = crypto.createHash("sha256").update(String(given || "")).digest();
  const b = crypto.createHash("sha256").update(API_KEY).digest();
  return crypto.timingSafeEqual(a, b);
};

const app = express();
app.use(
  cors({
    origin: ALLOWED_ORIGIN ? ALLOWED_ORIGIN.split(",").map((s) => s.trim()) : true,
    allowedHeaders: ["Content-Type", "x-api-key"],
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
  })
);
app.use(express.json({ limit: "5mb" }));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use((req, res, next) => {
  if (!sameKey(req.get("x-api-key"))) return res.status(401).json({ error: "Unauthorized" });
  next();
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
    const list = await orders.find(filter, { projection: { _id: 0 } }).sort({ ts: 1 }).limit(20000).toArray();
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
      await orders.bulkWrite(
        cleaned.map((o) => ({ replaceOne: { filter: { id: o.id }, replacement: o, upsert: true } })),
        { ordered: false }
      );
    }
    res.json({ saved: cleaned.length });
  } catch (e) {
    next(e);
  }
});

app.delete("/orders/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: "Invalid id" });
    const r = await orders.deleteOne({ id });
    res.json({ deleted: r.deletedCount });
  } catch (e) {
    next(e);
  }
});

app.delete("/orders", async (req, res, next) => {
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
