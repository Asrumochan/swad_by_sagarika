const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export const syncEnabled = Boolean(BASE);

let token = "";
let onUnauthorized = () => {};
export const setToken = (t) => {
  token = t || "";
};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

// Render's free tier can take up to a minute to wake up.
async function call(path, options = {}, authed = true) {
  const headers = { "Content-Type": "application/json" };
  if (authed && token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, { ...options, headers, signal: AbortSignal.timeout(65000) });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    const err = new Error(data?.error || `API ${res.status}`);
    err.status = res.status;
    if (res.status === 401 && authed) onUnauthorized();
    throw err;
  }
  return data;
}

const post = (path, body, authed = true) => call(path, { method: "POST", body: JSON.stringify(body) }, authed);

export const login = (username, pin) => post("/auth/login", { username, pin }, false);
export const changePin = (currentPin, newPin) => post("/auth/change-pin", { currentPin, newPin });

export const fetchOrders = () => call("/orders").then((d) => d.orders);
export const fetchMenu = () => call("/menu").then((d) => d.menu);
export const pushMenu = (menu) => post("/menu/replace", { menu });
export const pushOrders = (orders) => post("/orders/bulk", { orders });
export const removeOrder = (id) => call(`/orders/${id}`, { method: "DELETE" });
export const removeAllOrders = () => call("/orders?confirm=all", { method: "DELETE" });
