# Swaad by Sagarika POS

A React + Vite point-of-sale app for a small food stall.

## Features
- PIN lock with keypad (default PIN `2026`, changeable in Settings)
- Menu with **All / Veg / Non-Veg** filter, category chips and search
- Cart with payment mode (Cash/UPI/Card), discount and order note
- Printable bill after checkout
- **Today** dashboard: revenue, orders, average order, payment split, best sellers, CSV export
- **Income history**: day-wise revenue for 7 / 30 days / all time, drill into any day
- **Edit Menu**: add, edit and delete dishes, mark veg / non-veg
- Backup & restore (JSON), data stored in the browser (`localStorage`)

## Development
```
npm install
npm run dev
npm run build
```
Pushes to `main` are built and deployed to GitHub Pages by the workflow in `.github/workflows/pages.yml`.
