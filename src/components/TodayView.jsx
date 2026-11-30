import { dateKey, prettyDate, downloadCSV } from "../utils.js";
import { Stats, OrderList } from "./Shared.jsx";

export default function TodayView({ orders, onDelete, onPrint, onChangePayment }) {
  const today = dateKey();
  const list = orders.filter((o) => o.date === today);

  const exportCSV = () =>
    downloadCSV(`swaad-sales-${today}.csv`, [
      ["Order", "Time", "Items", "Subtotal", "Discount", "Total", "Payment", "Note", "Placed by"],
      ...list.map((o) => [
        o.no,
        new Date(o.ts).toLocaleTimeString("en-IN"),
        o.items.map((i) => `${i.qty}x ${i.name}`).join("; "),
        o.subtotal,
        o.discount,
        o.total,
        o.payment,
        o.note,
        o.placedBy || "",
      ]),
    ]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2>Today's Sales</h2>
          <p className="muted">{prettyDate(today)}</p>
        </div>
        <button className="btn ghost" onClick={exportCSV} disabled={!list.length}>
          <i className="fa-solid fa-file-csv" /> Export CSV
        </button>
      </div>
      <Stats orders={list} />
      <h3 className="section">Orders</h3>
      <OrderList orders={list} onDelete={onDelete} onPrint={onPrint} onChangePayment={onChangePayment} />
    </div>
  );
}
