import { useState } from "react";
import { DEFAULT_MENU, DEFAULT_PIN } from "./data.js";
import { useLocalStorage, migrateLegacyOrders, dateKey } from "./utils.js";
import MenuView from "./components/MenuView.jsx";
import TodayView from "./components/TodayView.jsx";
import HistoryView from "./components/HistoryView.jsx";
import ManageView from "./components/ManageView.jsx";
import SettingsView from "./components/SettingsView.jsx";
import Receipt from "./components/Receipt.jsx";

const NAV = [
  { id: "menu", label: "Menu", icon: "fa-utensils" },
  { id: "today", label: "Today", icon: "fa-chart-simple" },
  { id: "history", label: "Income", icon: "fa-indian-rupee-sign" },
  { id: "manage", label: "Edit Menu", icon: "fa-pen-to-square" },
  { id: "settings", label: "Settings", icon: "fa-gear" },
];

function Lock({ pin, onUnlock }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  const press = (d) => {
    setError(false);
    const next = (value + d).slice(0, 8);
    setValue(next);
    if (next === pin) {
      onUnlock();
    } else if (next.length >= pin.length) {
      setError(true);
      setValue("");
    }
  };

  return (
    <div className="lock">
      <div className="lock-card">
        <div className="logo">🍜</div>
        <h1>Swaad by Sagarika</h1>
        <p className="muted">Enter PIN to unlock</p>
        <div className={`dots ${error ? "err" : ""}`}>
          {Array.from({ length: pin.length }).map((_, i) => (
            <i key={i} className={i < value.length ? "on" : ""} />
          ))}
        </div>
        <div className="keypad">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <button key={n} onClick={() => press(String(n))}>
              {n}
            </button>
          ))}
          <button onClick={() => setValue("")}>
            <i className="fa-solid fa-xmark" />
          </button>
          <button onClick={() => press("0")}>0</button>
          <button onClick={() => setValue(value.slice(0, -1))}>
            <i className="fa-solid fa-delete-left" />
          </button>
        </div>
        <p className="lock-foot">With love, Asrumochan ❤️</p>
      </div>
    </div>
  );
}

export default function App() {
  const [pin, setPin] = useLocalStorage("swaad.pin", DEFAULT_PIN);
  const [menu, setMenu] = useLocalStorage("swaad.menu", DEFAULT_MENU);
  const [orders, setOrders] = useLocalStorage("swaad.orders", null, () => migrateLegacyOrders());
  const [locked, setLocked] = useState(true);
  const [tab, setTab] = useState("menu");
  const [cart, setCart] = useState([]);
  const [receipt, setReceipt] = useState(null);

  if (locked) return <Lock pin={pin} onUnlock={() => setLocked(false)} />;

  const checkout = (totals) => {
    const today = dateKey();
    const order = {
      id: Date.now(),
      no: orders.filter((o) => o.date === today).length + 1,
      ts: new Date().toISOString(),
      date: today,
      items: cart.map(({ id, name, price, qty, veg, category }) => ({ id, name, price, qty, veg, category })),
      ...totals,
    };
    setOrders([...orders, order]);
    setCart([]);
    setReceipt(order);
  };

  const deleteOrder = (o) => {
    if (confirm(`Delete order #${o.no}?`)) setOrders(orders.filter((x) => x.id !== o.id));
  };

  const todayRevenue = orders.filter((o) => o.date === dateKey()).reduce((s, o) => s + o.total, 0);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo sm">🍜</span>
          <div>
            <h1>Swaad by Sagarika</h1>
            <small>Today ₹{todayRevenue.toLocaleString("en-IN")}</small>
          </div>
        </div>
        <button className="icon light" onClick={() => setLocked(true)} aria-label="Lock">
          <i className="fa-solid fa-lock" />
        </button>
      </header>

      <div className="body">
        <nav className="nav">
          {NAV.map((n) => (
            <button key={n.id} className={tab === n.id ? "on" : ""} onClick={() => setTab(n.id)}>
              <i className={`fa-solid ${n.icon}`} />
              <span>{n.label}</span>
            </button>
          ))}
        </nav>

        <main className="main">
          {tab === "menu" && <MenuView menu={menu} cart={cart} setCart={setCart} onCheckout={checkout} />}
          {tab === "today" && <TodayView orders={orders} onDelete={deleteOrder} onPrint={setReceipt} />}
          {tab === "history" && <HistoryView orders={orders} onPrint={setReceipt} />}
          {tab === "manage" && <ManageView menu={menu} setMenu={setMenu} />}
          {tab === "settings" && (
            <SettingsView
              pin={pin}
              setPin={setPin}
              orders={orders}
              setOrders={setOrders}
              menu={menu}
              setMenu={setMenu}
            />
          )}
        </main>
      </div>

      <footer className="footer">
        <span>Proprietor: Chintu</span>
        <span>With love, Asrumochan ❤️</span>
      </footer>

      {receipt && <Receipt order={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
