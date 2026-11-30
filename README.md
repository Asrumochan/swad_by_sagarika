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

## Cloud sync (MongoDB)
Orders are always saved in the browser first, so billing works offline. If an API is configured, they are also synced to MongoDB Atlas (the header shows Synced / Offline; tap it to sync now). The first sync uploads orders saved before sync was enabled, and history from other devices is merged in. Deleting an order or clearing all sales also removes it from the cloud.

```
GitHub Pages (React)  --HTTPS + x-api-key-->  Render (server/)  -->  MongoDB Atlas
```

1. **Atlas:** create a free cluster and a database user. Under Network Access allow `0.0.0.0/0` (Render's free tier has no fixed IP). Copy the connection string.
2. **Render:** New Web Service (or Blueprint, using `render.yaml`) from this repo with root directory `server`. Set the environment variables:
   - `MONGODB_URI` – the Atlas connection string
   - `API_KEY` – a long random string
   - `ALLOWED_ORIGIN` – `https://asrumochan.github.io`
   - `DB_NAME` – optional, defaults to `swaad`
3. **GitHub:** under Settings > Secrets and variables > Actions, add the variable `VITE_API_URL` (your Render URL) and the secret `VITE_API_KEY` (the same value as `API_KEY`), then re-run the deploy workflow.

Never commit the connection string. The API key is embedded in the built site, so it only keeps random traffic out; it is not user authentication. Render's free tier sleeps when idle, so the first sync can take about a minute.

Run the API locally with `cd server && npm install && npm start` (set the variables above first). For the frontend, put `VITE_API_URL` and `VITE_API_KEY` in a local `.env.local` file.

## Development
```
npm install
npm run dev
npm run build
```
Pushes to `main` are built and deployed to GitHub Pages by the workflow in `.github/workflows/pages.yml`.
