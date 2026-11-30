import { inr, prettyDate, timeOf } from "../utils.js";

export default function Receipt({ order, onClose }) {
  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="receipt">
          <h2>Swaad by Sagarika</h2>
          <p className="center muted">
            Bill #{order.no} · {prettyDate(order.date)} {timeOf(order.ts)}
          </p>
          {order.placedBy && <p className="center muted">Served by {order.placedBy}</p>}
          <hr />
          {order.items.map((it) => (
            <div className="od-line" key={it.id}>
              <span className="grow">
                {it.qty} × {it.name}
              </span>
              <span>{inr(it.qty * it.price)}</span>
            </div>
          ))}
          <hr />
          {order.discount > 0 && (
            <div className="od-line">
              <span className="grow">Discount</span>
              <span>−{inr(order.discount)}</span>
            </div>
          )}
          <div className="od-line grand">
            <span className="grow">Total ({order.payment})</span>
            <span>{inr(order.total)}</span>
          </div>
          <p className="center muted">Thank you! Visit again 🙏</p>
        </div>
        <div className="foot-actions no-print">
          <button className="btn ghost" onClick={onClose}>
            Close
          </button>
          <button className="btn primary" onClick={() => window.print()}>
            <i className="fa-solid fa-print" /> Print
          </button>
        </div>
      </div>
    </div>
  );
}
