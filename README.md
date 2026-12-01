# Swaad by Sagarika POS

A React + Vite point-of-sale app for a small food stall.

## Features
- PIN lock with keypad in local mode, or username + PIN login with admin / user roles when the cloud API is set up
- Menu with **All / Veg / Non-Veg** filter, category chips and search
- Cart with payment mode (Cash/UPI/Card), discount and order note
- Printable bill after checkout
- **Today** dashboard: revenue, orders, average order, payment split, best sellers, CSV export
- **Income history**: day-wise revenue for 7 / 30 days / all time, drill into any day
- **Edit Menu**: add, edit and delete dishes, mark veg / non-veg
- Backup & restore (JSON), data stored in the browser (`localStorage`)

## Login and cloud sync (MongoDB)
Without an API configured, the app is a local-only POS with a single PIN lock (default `2026`, changeable in Settings).

With the API configured, users log in with a **username and PIN**. There is no sign-up screen: you create users yourself in MongoDB. Two roles exist:
- **admin** – everything, including Edit Menu, backup/restore, clearing sales and deleting orders
- **user** – take orders, view Today and Income, change their own PIN. No Edit Menu or Settings tools.

Orders are always saved in the browser first, so billing works offline. They sync to MongoDB Atlas (the header shows Synced / Offline; tap it to sync now). The first sync uploads orders saved before sync was enabled, and history from other devices is merged in. Users stay logged in on a device, and a previously used account can log in again even when the server is asleep.

```
GitHub Pages (React)  --HTTPS + login token-->  Render (server/)  -->  MongoDB Atlas
```

1. **Atlas:** create a free cluster and a database user. Under Network Access allow `0.0.0.0/0` (Render's free tier has no fixed IP). Copy the connection string.
2. **Render:** New Web Service (or Blueprint, using `render.yaml`) from this repo with root directory `server`. Set the environment variables:
   - `MONGODB_URI` – the Atlas connection string
   - `JWT_SECRET` – a long random string (the Blueprint generates one)
   - `ALLOWED_ORIGIN` – `https://asrumochan.github.io`
   - `DB_NAME` – optional, defaults to `swaad`
3. **GitHub:** under Settings > Secrets and variables > Actions, add the variable `VITE_API_URL` (your Render URL), then re-run the deploy workflow.
4. **Add users:** run `node server/add-user.js <username> <name> <admin|user> <pin>` (needs no install or database access). It prints a JSON document with a hashed PIN. In Atlas go to Browse Collections > database `swaad` > collection `users` (create it if missing) > Insert Document, switch to JSON view, and paste it. Usernames are lowercase.

To reset someone's PIN, generate a new document, then replace the `salt` and `hash` fields and increase `tokenVersion` by 1 so their old session stops working. To remove a user, delete their document.

**What syncs, and which side wins:** the cloud database is the source of truth. Tapping Sync (or the automatic sync every minute) replaces the local order list and menu with what is in MongoDB, so edits and deletions you make directly in Atlas show up in the app, including prices. Orders and menu changes made in the app are uploaded first.
- `orders` collection: one document per day, keyed by its date as `_id`, with an `orders` array containing that day's orders (`id`, `no`, `ts`, `date`, `items`, `subtotal`, `discount`, `total`, `payment`, `note`, `placedBy`). The API migrates existing per-order documents to this format when it starts. If you edit an order's `items` or prices by hand, also update its `total`.
- `menu` collection: one document per dish with `id` (number, unique), `name`, `category`, `price` and `veg` (true/false). `pos` controls the display order. The first admin sync seeds this collection from the app's menu.
- Normal users can't upload menu changes or delete orders; only admins can.

Never commit the connection string. Logins are rate limited (5 wrong attempts locks that username for 15 minutes), but short PINs are still weak, so prefer 6 or more digits for admins. Render's free tier sleeps when idle, so the first login or sync can take about a minute.

Run the API locally with `cd server && npm install && npm start` (set the variables above first). For the frontend, put `VITE_API_URL` in a local `.env.local` file.

## Development
```
npm install
npm run dev
npm run build
```
Pushes to `main` are built and deployed to GitHub Pages by the workflow in `.github/workflows/pages.yml`.

If a deploy fails with "Multiple artifacts named github-pages", don't use Re-run. Start a fresh run from Actions > Deploy to GitHub Pages > Run workflow, or push a new commit.
