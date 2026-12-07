# DoNn Lappy Manager — installable PWA (v1)

A mobile-first, dark-navy business tracker for laptop resale and services. Currency is Philippine peso (PHP).

## Features
- Add/edit inventory with a classification (laptop, desktop PC, monitor, accessory, component, or other), purchase cost, asking price, purchase date, specifications, source and notes.
- Search and filter inventory, sales, service jobs and expenses; lists are grouped by classification or category.
- Add laptop-specific repair expenses and additional costs.
- Mark inventory sold and record sale price, date, fees and buyer.
- Track service jobs by type and status, with service costs and paid amounts; record categorized operating expenses.
- Monthly profit-and-loss dashboard and downloadable CSV / print-to-PDF reports.
- Offline caching after first load, Android home-screen installation, JSON export/import.

## Run locally
Requires a local HTTP server (opening `index.html` as `file://` does not enable service workers):

```bash
cd donn-lappy-manager
python3 -m http.server 8000
```

Open `http://localhost:8000` on the same computer. For testing on a phone, use a deployed HTTPS URL; `localhost` on your computer is not `localhost` on your phone.

## Deploy (GitHub Pages)
1. Create a GitHub repository and upload `index.html`, `sw.js`, `manifest.webmanifest`, and `icon.svg` to the repository root.
2. Repository Settings → Pages → Build and deployment → Deploy from a branch → main / root.
3. Wait for the HTTPS GitHub Pages URL. Open it in Chrome on Android.
4. Chrome menu → **Add to Home screen** / **Install app**.

Alternatively deploy the folder to Netlify or Cloudflare Pages as a static site with HTTPS.

## Important data/security limitations
- **Local-only**: data is saved in this browser's `localStorage`, not on a server. No accounts, multi-device synchronization, or server backups.
- Export JSON backups frequently and keep them securely. Imports are checked for valid fields, amounts, dates, and laptop references before they can replace browser records. The restore prompt shows record counts. If saved browser data cannot be read, the app leaves it untouched and offers a raw export or restore from a valid backup.
- If browser storage is full or unavailable, the app reports the save failure and reverts the unsaved change in the screen. Export a backup and free browser storage before continuing.
- **No automatic monthly emails** in v1. Reports can be exported manually. Automated sending needs a secure backend, scheduler, and an email provider, plus user authentication and data synchronization.
- Do not use this as a multi-user or public-data app without implementing backend security.
- Initial inventory is blank on purpose because historical records are not verified.

## Profit calculation
- A laptop's inventory value while unsold = purchase cost + its recorded unit-specific repair/extra costs.
- Repairs dated on or before the sale date are included in the laptop's cost of goods sold in the sale month.
- Sold-unit profit = sale price − sale fees − purchase cost − repairs dated on or before the sale.
- A unit cost dated after the sale is treated as a post-sale cost in the month of that repair. It reduces monthly and all-time laptop profit without changing the original sale-month profit.
- Monthly net recorded profit = sale-month laptop profit + service revenue − service costs − operating expenses − post-sale laptop costs recorded in that month.
- Unsold inventory is **not** expensed as a monthly loss; it appears as inventory capital on the dashboard. Its repairs remain capitalized until sale.
- Cost history on each inventory item shows the transaction date and how each repair is treated. A repair entered later with a date on or before the sale will be allocated to cost of goods sold and update that sale month's profit.
- This is a simplified management P&L, not a formal accrual accounting or tax statement.

## Recommended next version
Use Supabase (auth + Postgres + row-level security) or another secure backend, plus a scheduled email service (Resend or similar) for monthly email reports. Keep secrets only on the server.

