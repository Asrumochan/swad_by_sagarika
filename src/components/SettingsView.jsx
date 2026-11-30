import { useState } from "react";
import { DEFAULT_MENU } from "../data.js";

export default function SettingsView({ pin, setPin, orders, restoreOrders, clearAllOrders, menu, setMenu }) {
  const [newPin, setNewPin] = useState("");

  const savePin = (e) => {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(newPin)) return alert("PIN must be 4–8 digits.");
    setPin(newPin);
    setNewPin("");
    alert("PIN updated.");
  };

  const backup = () => {
    const blob = new Blob([JSON.stringify({ orders, menu })], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `swaad-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const restore = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    file.text().then((t) => {
      try {
        const d = JSON.parse(t);
        if (!Array.isArray(d.orders) || !Array.isArray(d.menu)) throw new Error();
        if (!confirm("Replace current data with this backup?")) return;
        restoreOrders(d.orders);
        setMenu(d.menu);
      } catch {
        alert("Invalid backup file.");
      }
    });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2>Settings</h2>
          <p className="muted">PIN, backup and reset</p>
        </div>
      </div>

      <form className="card form" onSubmit={savePin}>
        <h3>Change PIN</h3>
        <div className="row2">
          <input
            type="password"
            inputMode="numeric"
            placeholder="New PIN (4–8 digits)"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
          />
          <button className="btn primary">Update PIN</button>
        </div>
      </form>

      <div className="card form">
        <h3>Backup &amp; restore</h3>
        <p className="muted">Data lives in this browser only. Download a backup regularly.</p>
        <div className="foot-actions left">
          <button className="btn ghost" onClick={backup}>
            <i className="fa-solid fa-download" /> Download backup
          </button>
          <label className="btn ghost">
            <i className="fa-solid fa-upload" /> Restore
            <input type="file" accept="application/json" hidden onChange={restore} />
          </label>
        </div>
      </div>

      <div className="card form">
        <h3>Danger zone</h3>
        <div className="foot-actions left">
          <button className="btn danger" onClick={() => confirm("Delete ALL sales history?") && clearAllOrders()}>
            Clear all sales
          </button>
          <button className="btn danger" onClick={() => confirm("Reset menu to defaults?") && setMenu(DEFAULT_MENU)}>
            Reset menu
          </button>
        </div>
      </div>
    </div>
  );
}
