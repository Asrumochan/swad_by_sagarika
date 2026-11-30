import { useState } from "react";
import { inr } from "../utils.js";
import { VegMark } from "./VegMark.jsx";

const blank = { name: "", price: "", category: "", veg: true };

export default function ManageView({ menu, setMenu }) {
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const categories = [...new Set(menu.map((m) => m.category))];

  const save = (e) => {
    e.preventDefault();
    const item = {
      name: form.name.trim(),
      category: form.category.trim() || "Other",
      price: Number(form.price),
      veg: form.veg,
    };
    if (!item.name || form.price === "" || !(item.price >= 0)) return;
    if (editing) {
      setMenu(menu.map((m) => (m.id === editing ? { ...m, ...item } : m)));
    } else {
      setMenu([...menu, { ...item, id: Date.now() }]);
    }
    setForm(blank);
    setEditing(null);
  };

  const edit = (m) => {
    setEditing(m.id);
    setForm({ name: m.name, price: String(m.price), category: m.category, veg: m.veg });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = (m) => {
    if (confirm(`Delete "${m.name}" from the menu?`)) setMenu(menu.filter((x) => x.id !== m.id));
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2>Manage Menu</h2>
          <p className="muted">Add, edit or remove dishes</p>
        </div>
      </div>

      <form className="card form" onSubmit={save}>
        <h3>{editing ? "Edit dish" : "Add dish"}</h3>
        <div className="form-grid">
          <input placeholder="Dish name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input
            placeholder="Price ₹"
            type="number"
            min="0"
            inputMode="numeric"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
          />
          <input
            placeholder="Category"
            list="cats"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <datalist id="cats">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <div className="seg">
            <button type="button" className={form.veg ? "on veg" : ""} onClick={() => setForm({ ...form, veg: true })}>
              Veg
            </button>
            <button
              type="button"
              className={!form.veg ? "on nonveg" : ""}
              onClick={() => setForm({ ...form, veg: false })}
            >
              Non-Veg
            </button>
          </div>
        </div>
        <div className="foot-actions">
          {editing && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setEditing(null);
                setForm(blank);
              }}
            >
              Cancel
            </button>
          )}
          <button className="btn primary" type="submit">
            {editing ? "Update" : "Add to menu"}
          </button>
        </div>
      </form>

      <div className="card list">
        {menu.map((m) => (
          <div className="mrow" key={m.id}>
            <VegMark veg={m.veg} />
            <div className="grow">
              {m.name}
              <small className="muted"> · {m.category}</small>
            </div>
            <b>{inr(m.price)}</b>
            <button className="icon" onClick={() => edit(m)} aria-label="Edit">
              <i className="fa-solid fa-pen" />
            </button>
            <button className="icon red" onClick={() => remove(m)} aria-label="Delete">
              <i className="fa-solid fa-trash-can" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
