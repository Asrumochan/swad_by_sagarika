import { useEffect, useState } from "react";

export function useLocalStorage(key, initial, legacy) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch {
      /* fall through to defaults */
    }
    return legacy ? legacy() : initial;
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue];
}

export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

export const dateKey = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const prettyDate = (key) =>
  new Date(key + "T00:00:00").toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const timeOf = (ts) =>
  new Date(ts).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

// Orders saved by the old version only had a localized time string and no date.
export function migrateLegacyOrders() {
  try {
    const raw = localStorage.getItem("swaadDailySales");
    if (!raw) return [];
    const old = JSON.parse(raw);
    return old.map((o, i) => ({
      id: o.id,
      no: i + 1,
      ts: new Date(o.id).toISOString(),
      date: dateKey(new Date(o.id)),
      items: o.items.map((it) => ({ ...it, veg: !/non-veg|chicken|egg|omelette/i.test(it.name) })),
      subtotal: o.total,
      discount: 0,
      total: o.total,
      payment: "Cash",
      note: "",
    }));
  } catch {
    return [];
  }
}

export function downloadCSV(filename, rows) {
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(esc).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function summarize(orders) {
  const revenue = orders.reduce((s, o) => s + o.total, 0);
  const byPayment = {};
  const itemMap = {};
  let discount = 0;
  orders.forEach((o) => {
    byPayment[o.payment] = (byPayment[o.payment] || 0) + o.total;
    discount += o.discount || 0;
    o.items.forEach((it) => {
      const k = it.name + "|" + it.category;
      itemMap[k] = itemMap[k] || { name: it.name, qty: 0, amount: 0 };
      itemMap[k].qty += it.qty;
      itemMap[k].amount += it.qty * it.price;
    });
  });
  const items = Object.values(itemMap).sort((a, b) => b.qty - a.qty);
  return {
    revenue,
    count: orders.length,
    avg: orders.length ? Math.round(revenue / orders.length) : 0,
    discount,
    byPayment,
    items,
  };
}
