const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const KEY = import.meta.env.VITE_API_KEY || "";

export const syncEnabled = Boolean(BASE);

// Render's free tier can take up to a minute to wake up.
async function call(path, options = {}) {
  const res = await fetch(BASE + path, {
    ...options,
    signal: AbortSignal.timeout(65000),
    headers: { "Content-Type": "application/json", "x-api-key": KEY },
  });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

export const fetchOrders = () => call("/orders").then((d) => d.orders);
export const pushOrders = (orders) => call("/orders/bulk", { method: "POST", body: JSON.stringify({ orders }) });
export const removeOrder = (id) => call(`/orders/${id}`, { method: "DELETE" });
export const removeAllOrders = () => call("/orders?confirm=all", { method: "DELETE" });
