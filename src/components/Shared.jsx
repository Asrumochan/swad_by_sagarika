import { useState } from "react";
import { inr, timeOf, summarize } from "../utils.js";
import { PAYMENT_MODES } from "../data.js";
import { VegMark } from "./VegMark.jsx";

export function Stats({ orders }) {
  const s = summarize(orders);
  return (
    <>
      <div className="stats">
        <div className="stat hero">
          <span>Revenue</span>
          <b>{inr(s.revenue)}</b>
        </div>
        <div className="stat">
          <span>Orders</span>
          <b>{s.count}</b>
        </div>
        <div className="stat">
          <span>Avg. order</span>
          <b>{inr(s.avg)}</b>
        </div>
        <div className="stat">
          <span>Discounts</span>
          <b>{inr(s.discount)}</b>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h3>Payment split</h3>
          {Object.keys(s.byPayment).length === 0 && <div className="empty small">No data</div>}
          {Object.entries(s.byPayment).map(([k, v]) => (
            <div className="bar-row" key={k}>
              <span>{k}</span>
              <div className="bar">
                <i style={{ width: `${s.revenue ? (v / s.revenue) * 100 : 0}%` }} />
              </div>
              <b>{inr(v)}</b>
            </div>
          ))}
        </div>
        <div className="card">
          <h3>Best sellers</h3>
          {s.items.length === 0 && <div className="empty small">No data</div>}
          {s.items.slice(0, 5).map((it, i) => (
            <div className="bar-row" key={it.name + i}>
              <span className="grow">
                {i + 1}. {it.name}
              </span>
              <b>{it.qty} sold</b>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export function OrderList({ orders, onDelete, onPrint, onChangePayment }) {
  const [open, setOpen] = useState(null);
  if (!orders.length) return <div className="empty">No orders yet.</div>;
  return (
    <div className="orders">
      {[...orders].reverse().map((o) => (
        <div className="order" key={o.id}>
          <button className="order-head" onClick={() => setOpen(open === o.id ? null : o.id)}>
            <span className="order-no">#{o.no}</span>
            <span className="muted">{timeOf(o.ts)}</span>
            <span className="tag">{o.payment}</span>
            {o.placedBy && (
              <span className="by">
                <i className="fa-solid fa-user" /> {o.placedBy}
              </span>
            )}
            <span className="grow" />
            <b className="money">{inr(o.total)}</b>
            <i className={`fa-solid fa-chevron-${open === o.id ? "up" : "down"} muted`} />
          </button>
          {open === o.id && (
            <div className="order-detail">
              {o.items.map((it) => (
                <div className="od-line" key={it.id}>
                  <VegMark veg={it.veg} />
                  <span className="grow">
                    {it.qty} × {it.name}
                  </span>
                  <span>{inr(it.qty * it.price)}</span>
                </div>
              ))}
              {o.discount > 0 && (
                <div className="od-line muted">
                  <span className="grow">Discount</span>
                  <span>−{inr(o.discount)}</span>
                </div>
              )}
              {o.note && <div className="muted note">Note: {o.note}</div>}
              {o.placedBy && <div className="muted note">Placed by: {o.placedBy}</div>}
              {onChangePayment && (
                <div className="od-pay">
                  <span className="muted">Payment</span>
                  <div className="seg">
                    {PAYMENT_MODES.map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={o.payment === p ? "on veg" : ""}
                        onClick={() => o.payment !== p && onChangePayment(o, p)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="od-actions">
                <button className="btn ghost sm" onClick={() => onPrint(o)}>
                  <i className="fa-solid fa-print" /> Bill
                </button>
                {onDelete && (
                  <button className="btn danger sm" onClick={() => onDelete(o)}>
                    <i className="fa-solid fa-trash-can" /> Delete
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
