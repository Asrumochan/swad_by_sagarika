import { useState } from "react";
import { inr, prettyDate, summarize, downloadCSV } from "../utils.js";
import { Stats, OrderList } from "./Shared.jsx";

const RANGES = [
  { id: 7, label: "7 days" },
  { id: 30, label: "30 days" },
  { id: 0, label: "All time" },
];

export default function HistoryView({ orders, onPrint, onChangePayment }) {
  const [range, setRange] = useState(7);
  const [selected, setSelected] = useState(null);

  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (range - 1));
  const filtered = range ? orders.filter((o) => new Date(o.ts) >= cutoff) : orders;

  const days = {};
  filtered.forEach((o) => (days[o.date] = [...(days[o.date] || []), o]));
  const dayRows = Object.keys(days)
    .sort()
    .reverse()
    .map((d) => ({ date: d, orders: days[d], ...summarize(days[d]) }));
  const max = Math.max(1, ...dayRows.map((d) => d.revenue));

  const exportCSV = () =>
    downloadCSV("swaad-income-history.csv", [
      ["Date", "Orders", "Revenue", "Cash", "UPI"],
      ...dayRows.map((d) => [
        d.date,
        d.count,
        d.revenue,
        d.byPayment.Cash || 0,
        d.byPayment.UPI || 0,
      ]),
    ]);

  const sel = dayRows.find((d) => d.date === selected);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2>Income History</h2>
          <p className="muted">Day-wise revenue</p>
        </div>
        <button className="btn ghost" onClick={exportCSV} disabled={!dayRows.length}>
          <i className="fa-solid fa-file-csv" /> Export CSV
        </button>
      </div>

      <div className="chips">
        {RANGES.map((r) => (
          <button key={r.id} className={`chip ${range === r.id ? "on" : ""}`} onClick={() => setRange(r.id)}>
            {r.label}
          </button>
        ))}
      </div>

      <Stats orders={filtered} />

      <h3 className="section">Daily breakdown</h3>
      {dayRows.length === 0 ? (
        <div className="empty">No sales in this period.</div>
      ) : (
        <div className="card days">
          {dayRows.map((d) => (
            <button
              key={d.date}
              className={`day ${selected === d.date ? "on" : ""}`}
              onClick={() => setSelected(selected === d.date ? null : d.date)}
            >
              <span className="day-date">{prettyDate(d.date)}</span>
              <span className="muted day-count">{d.count} orders</span>
              <div className="bar">
                <i style={{ width: `${(d.revenue / max) * 100}%` }} />
              </div>
              <b className="money">{inr(d.revenue)}</b>
            </button>
          ))}
        </div>
      )}

      {sel && (
        <>
          <h3 className="section">{prettyDate(sel.date)}</h3>
          <OrderList orders={sel.orders} onPrint={onPrint} onChangePayment={onChangePayment} />
        </>
      )}
    </div>
  );
}
