import { useMemo, useState } from "react";
import { inr } from "../utils.js";
import { PAYMENT_MODES } from "../data.js";
import { VegMark } from "./VegMark.jsx";

export default function MenuView({ menu, cart, setCart, onCheckout }) {
  const [diet, setDiet] = useState("all");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [payment, setPayment] = useState("Cash");
  const [discount, setDiscount] = useState("");
  const [note, setNote] = useState("");

  const dietMenu = menu.filter((m) => diet === "all" || (diet === "veg") === m.veg);
  const categories = ["All", ...new Set(dietMenu.map((m) => m.category))];
  const activeCategory = categories.includes(category) ? category : "All";

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dietMenu.filter(
      (m) =>
        (activeCategory === "All" || m.category === activeCategory) &&
        (!q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
    );
  }, [dietMenu, activeCategory, query]);

  const qtyOf = (id) => cart.find((c) => c.id === id)?.qty || 0;
  const add = (item) =>
    setCart((c) =>
      c.some((x) => x.id === item.id)
        ? c.map((x) => (x.id === item.id ? { ...x, qty: x.qty + 1 } : x))
        : [...c, { ...item, qty: 1 }]
    );
  const change = (id, d) =>
    setCart((c) => c.map((x) => (x.id === id ? { ...x, qty: x.qty + d } : x)).filter((x) => x.qty > 0));

  const count = cart.reduce((s, c) => s + c.qty, 0);
  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const disc = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const total = subtotal - disc;

  const submit = () => {
    if (!cart.length) return;
    onCheckout({ subtotal, discount: disc, total, payment, note: note.trim() });
    setDiscount("");
    setNote("");
    setPayment("Cash");
    setCartOpen(false);
  };

  return (
    <div className="pos">
      <section className="pos-menu">
        <div className="toolbar">
          <div className="diet-filter" role="group" aria-label="Veg or non-veg filter">
            <button className={`diet all ${diet === "all" ? "on" : ""}`} onClick={() => setDiet("all")}>
              All
            </button>
            <button className={`diet veg ${diet === "veg" ? "on" : ""}`} onClick={() => setDiet("veg")}>
              <VegMark veg /> Veg
            </button>
            <button className={`diet nonveg ${diet === "nonveg" ? "on" : ""}`} onClick={() => setDiet("nonveg")}>
              <VegMark veg={false} /> Non-Veg
            </button>
          </div>
          <div className="search">
            <i className="fa-solid fa-magnifying-glass" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search dishes…" />
          </div>
        </div>

        <div className="chips">
          {categories.map((c) => (
            <button key={c} className={`chip ${c === activeCategory ? "on" : ""}`} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="empty">No dishes match.</div>
        ) : (
          <div className="grid">
            {visible.map((m) => {
              const q = qtyOf(m.id);
              return (
                <button key={m.id} className={`dish ${q ? "picked" : ""}`} onClick={() => add(m)}>
                  <div className="dish-top">
                    <VegMark veg={m.veg} />
                    {q > 0 && <span className="badge">{q}</span>}
                  </div>
                  <div className="dish-name">{m.name}</div>
                  <div className="dish-meta">
                    <span className="dish-cat">{m.category}</span>
                    <span className="dish-price">{inr(m.price)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <aside className={`cart ${cartOpen ? "open" : ""}`}>
        <button className="cart-head" onClick={() => setCartOpen(!cartOpen)}>
          <span>
            <i className="fa-solid fa-bag-shopping" /> Current Order <b>({count})</b>
          </span>
          <span className="cart-head-total">{inr(total)}</span>
          <i className="fa-solid fa-chevron-up cart-chevron" />
        </button>

        <div className="cart-body">
          {cart.length === 0 ? (
            <div className="empty">Tap a dish to add it</div>
          ) : (
            cart.map((c) => (
              <div className="line" key={c.id}>
                <VegMark veg={c.veg} />
                <div className="line-name">
                  {c.name}
                  <small>{inr(c.price)}</small>
                </div>
                <div className="stepper">
                  <button onClick={() => change(c.id, -1)}>−</button>
                  <span>{c.qty}</span>
                  <button onClick={() => change(c.id, 1)}>+</button>
                </div>
                <div className="line-total">{inr(c.price * c.qty)}</div>
              </div>
            ))
          )}
        </div>

        <div className="cart-foot">
          <div className="pay-modes">
            {PAYMENT_MODES.map((p) => (
              <button key={p} className={payment === p ? "on" : ""} onClick={() => setPayment(p)}>
                {p}
              </button>
            ))}
          </div>
          <div className="row2">
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="Discount ₹"
            />
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note / table" />
          </div>
          {disc > 0 && (
            <div className="sum">
              <span>Subtotal</span>
              <span>{inr(subtotal)}</span>
            </div>
          )}
          {disc > 0 && (
            <div className="sum">
              <span>Discount</span>
              <span>−{inr(disc)}</span>
            </div>
          )}
          <div className="sum grand">
            <span>Total</span>
            <span>{inr(total)}</span>
          </div>
          <div className="foot-actions">
            <button className="btn ghost" onClick={() => setCart([])} disabled={!cart.length}>
              Clear
            </button>
            <button className="btn primary" onClick={submit} disabled={!cart.length}>
              Checkout &amp; Save
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
