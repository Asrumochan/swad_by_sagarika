import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_MENU, DEFAULT_PIN } from "./data.js";
import {
  fetchMenu,
  fetchOrders,
  pushMenu,
  pushOrders,
  removeAllOrders,
  removeOrder,
  setToken,
  setUnauthorizedHandler,
  syncEnabled,
} from "./api.js";
import { forgetToken, rememberUser } from "./auth.js";
import Login from "./components/Login.jsx";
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
  const [pendingPush, setPendingPush] = useLocalStorage("swaad.pendingPush", []);
  const [pendingDel, setPendingDel] = useLocalStorage("swaad.pendingDel", []);
  const [firstSyncDone, setFirstSyncDone] = useLocalStorage("swaad.firstSyncDone", false);
  const [menuDirty, setMenuDirty] = useLocalStorage("swaad.menuDirty", false);
  const [locked, setLocked] = useState(true);
  const [tab, setTab] = useState("menu");
  const [cart, setCart] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [syncState, setSyncState] = useState(syncEnabled ? "syncing" : "off");
  const [session, setSession] = useLocalStorage("swaad.session", null);
  const [loginNotice, setLoginNotice] = useState("");

  setToken(session?.token);
  const active = syncEnabled ? Boolean(session) : !locked;
  const isAdmin = !syncEnabled || session?.role === "admin";

  const latest = useRef({});
  latest.current = { orders, pendingPush, pendingDel, firstSyncDone, session, menu, menuDirty };
  const busy = useRef(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      const s = latest.current.session;
      if (s) forgetToken(s.username);
      setSession(null);
      setTab("menu");
      setLoginNotice("Your session expired. Please log in again.");
    });
  }, [setSession]);

  const sync = useCallback(async () => {
    if (!syncEnabled || busy.current) return;
    busy.current = true;
    setSyncState("syncing");
    try {
      const {
        orders: local,
        pendingPush: push,
        pendingDel: pendingDeletes,
        firstSyncDone: first,
        session: who,
        menu: menuAtStart,
        menuDirty: dirty,
      } = latest.current;
      const admin = who?.role === "admin";

      // Only admins may delete cloud orders or change the cloud menu.
      const del = admin ? pendingDeletes : [];
      for (const id of del) await removeOrder(id);
      const deleted = new Set(del);

      // The first sync uploads everything saved before cloud sync existed.
      const pushSet = new Set(push);
      const toPush = local.filter((o) => !deleted.has(o.id) && (!first || pushSet.has(o.id)));
      if (toPush.length) await pushOrders(toPush);
      const pushed = new Set(toPush.map((o) => o.id));

      const menuPushed = admin && dirty;
      if (menuPushed) await pushMenu(menuAtStart);

      const [remote, remoteMenu] = await Promise.all([fetchOrders(), fetchMenu()]);

      // An empty cloud menu is seeded from the admin's local menu.
      if (!remoteMenu.length && admin && !menuPushed) await pushMenu(menuAtStart);

      setPendingDel((cur) => cur.filter((id) => !deleted.has(id)));
      setPendingPush((cur) => cur.filter((id) => !pushed.has(id)));
      setFirstSyncDone(true);

      // The cloud is the source of truth: edits and deletions made there show up here.
      // Orders created locally while this sync was running are kept.
      const localIds = new Set(local.map((o) => o.id));
      const remoteIds = new Set(remote.map((o) => o.id));
      const stillDeleting = new Set(pendingDeletes.filter((id) => !deleted.has(id)));
      setOrders((cur) => {
        const fresh = cur.filter((o) => !localIds.has(o.id) && !remoteIds.has(o.id));
        return [...remote.filter((o) => !stillDeleting.has(o.id)), ...fresh].sort((a, b) =>
          a.ts.localeCompare(b.ts)
        );
      });

      const editedMeanwhile = latest.current.menu !== menuAtStart;
      if (menuPushed && !editedMeanwhile) setMenuDirty(false);
      if (!editedMeanwhile && remoteMenu.length) {
        setMenu(remoteMenu);
        // Keep items already in the cart in step with new prices and names.
        setCart((cart) =>
          cart.map((c) => {
            const m = remoteMenu.find((x) => x.id === c.id);
            return m ? { ...c, name: m.name, price: m.price, veg: m.veg, category: m.category } : c;
          })
        );
      }
      setSyncState("synced");
    } catch {
      setSyncState("offline");
    } finally {
      busy.current = false;
    }
  }, [setOrders, setPendingDel, setPendingPush, setFirstSyncDone, setMenu, setMenuDirty]);

  useEffect(() => {
    if (!active || !syncEnabled) return;
    sync();
    const timer = setInterval(sync, 60000);
    window.addEventListener("online", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", sync);
    };
  }, [active, sync]);

  // Push right away when an order is saved or deleted, or the menu is edited.
  useEffect(() => {
    if (active && (pendingPush.length || pendingDel.length || menuDirty)) sync();
  }, [pendingPush.length, pendingDel.length, menuDirty, active, sync]);

  const updateMenu = (next) => {
    setMenu(next);
    if (syncEnabled) setMenuDirty(true);
  };

  const startSession = (user, token) => {
    setSession({ ...user, token });
    setLoginNotice("");
    setTab("menu");
  };
  const refreshSession = (user, token) =>
    setSession((s) => (s && s.username === user.username ? { ...user, token } : s));
  const pinChanged = async (user, newPin, token) => {
    await rememberUser(user, newPin, token);
    setSession({ ...user, token });
  };
  const logout = () => {
    if (syncEnabled) setSession(null);
    else setLocked(true);
    setTab("menu");
  };

  if (syncEnabled && !session) {
    return <Login notice={loginNotice} onLoggedIn={startSession} onRefresh={refreshSession} />;
  }
  if (!syncEnabled && locked) return <Lock pin={pin} onUnlock={() => setLocked(false)} />;

  const checkout = (totals) => {
    const today = dateKey();
    const order = {
      id: Date.now(),
      no: orders.filter((o) => o.date === today).length + 1,
      ts: new Date().toISOString(),
      date: today,
      placedBy: session?.name || "",
      items: cart.map(({ id, name, price, qty, veg, category }) => ({ id, name, price, qty, veg, category })),
      ...totals,
    };
    setOrders([...orders, order]);
    setPendingPush((p) => [...p, order.id]);
    setCart([]);
    setReceipt(order);
  };

  const deleteOrder = (o) => {
    if (!confirm(`Delete order #${o.no}?`)) return;
    setOrders(orders.filter((x) => x.id !== o.id));
    setPendingPush((p) => p.filter((id) => id !== o.id));
    if (syncEnabled) setPendingDel((p) => [...p, o.id]);
  };

  const restoreOrders = (list) => {
    setOrders(list);
    setPendingPush(list.map((o) => o.id));
  };

  const changePayment = (order, payment) => {
    setOrders((cur) => cur.map((o) => (o.id === order.id ? { ...o, payment } : o)));
    setPendingPush((p) => (p.includes(order.id) ? p : [...p, order.id]));
  };

  const clearAllOrders = async () => {
    if (syncEnabled) {
      try {
        await removeAllOrders();
      } catch {
        return alert("Couldn't reach the cloud database. Sales were not cleared.");
      }
    }
    setOrders([]);
    setPendingPush([]);
    setPendingDel([]);
  };

  const todayRevenue = orders.filter((o) => o.date === dateKey()).reduce((s, o) => s + o.total, 0);
  const syncLabel = { syncing: "Syncing…", synced: "Synced", offline: "Offline" }[syncState];

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo sm">🍜</span>
          <div>
            <h1>Swaad by Sagarika</h1>
            <small>
              Today ₹{todayRevenue.toLocaleString("en-IN")}
              {syncEnabled && session ? ` · ${session.name}` : ""}
            </small>
          </div>
        </div>
        <div className="top-actions">
          {syncEnabled && (
            <button className={`sync ${syncState}`} onClick={sync} aria-label="Sync now">
              <i className={`fa-solid ${syncState === "offline" ? "fa-cloud-bolt" : "fa-cloud"}`} /> {syncLabel}
            </button>
          )}
          <button className="icon light" onClick={logout} aria-label={syncEnabled ? "Log out" : "Lock"}>
            <i className={`fa-solid ${syncEnabled ? "fa-right-from-bracket" : "fa-lock"}`} />
          </button>
        </div>
      </header>

      <div className="body">
        <nav className="nav">
          {NAV.filter((n) => isAdmin || n.id !== "manage").map((n) => (
            <button key={n.id} className={tab === n.id ? "on" : ""} onClick={() => setTab(n.id)}>
              <i className={`fa-solid ${n.icon}`} />
              <span>{n.label}</span>
            </button>
          ))}
        </nav>

        <main className="main">
          {tab === "menu" && <MenuView menu={menu} cart={cart} setCart={setCart} onCheckout={checkout} />}
          {tab === "today" && (
            <TodayView
              orders={orders}
              onDelete={isAdmin ? deleteOrder : undefined}
              onPrint={setReceipt}
              onChangePayment={changePayment}
            />
          )}
          {tab === "history" && <HistoryView orders={orders} onPrint={setReceipt} onChangePayment={changePayment} />}
          {tab === "manage" && isAdmin && <ManageView menu={menu} setMenu={updateMenu} />}
          {tab === "settings" && (
            <SettingsView
              auth={syncEnabled ? { user: session, onPinChanged: pinChanged } : null}
              isAdmin={isAdmin}
              pin={pin}
              setPin={setPin}
              orders={orders}
              restoreOrders={restoreOrders}
              clearAllOrders={clearAllOrders}
              menu={menu}
              setMenu={updateMenu}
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
