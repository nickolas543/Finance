# Finance: a household money app for phone and PC

![Finance home screen on a PC, with the money left this month, account balances and upcoming payments](docs/images/home-desktop.png)

## Hi, I'm Nickolas 👋

I'm a systems engineer. I build websites, web systems and applications.

This project is a personal finance app I made for families in Peru. I built it first for my own family, as something friendlier than a spreadsheet.

---

## About the project

Keeping track of a household means school fees, university, phone plans, utilities, food and debts, all in different places. A spreadsheet can hold that, but nobody wants to open one to write down a taxi ride.

In Finance you type or say a sentence such as **"gasté 50 soles en comida con Yape"** ("I spent 50 soles on food with Yape"). The app works out the amount, the category, the date and the account. From those entries it answers the questions that matter: how much is left, what is due next and how much can still be spent this month.

It runs on Android and Windows, keeps working without internet, and syncs between devices when there is a connection. The interface is in Spanish or English, and totals are in Peruvian soles. Entries can also be made in US dollars.

| Phone | Budget | Savings goals |
| --- | --- | --- |
| ![Home screen on a phone](docs/images/home-phone.png) | ![Monthly limits by category](docs/images/budget-phone.png) | ![Savings goals with progress bars](docs/images/goals-phone.png) |

All the screenshots use sample data.

### Screens

| Screen | What it does |
| --- | --- |
| Inicio (Home) | Money left this month, what can still be spent, balances, next payments and a short summary |
| Movimientos (Transactions) | Search, filter and edit, with a 30-day trash |
| Estadísticas (Statistics) | Spending by category, comparison with the previous period and a 6-month chart |
| Cuentas (Accounts) | Balances for cash, bank, Yape and credit card, and transfers between them |
| Presupuesto (Budget) | Monthly limits by category, with warnings at 80% and when the limit is passed |
| Metas (Goals) | Savings goals and how much to set aside each month to arrive on time |
| Deudas (Debts) | What you owe and what others owe you, with payments and progress |
| Pagos (Bills) | Recurring bills, calendar and reminders |
| Reporte (Report) | A one-page A4 report to print or save as PDF |

## Download

The Android app (`.apk`) and the Windows installer (`-setup.exe`) are on the [latest release](https://github.com/nickolas543/Finance/releases/latest). New accounts get a 30-day free trial; after that the app needs a one-time activation code.

## Features

- **Entries in plain language:** a local parser understands amounts, numbers written as words, dates such as "ayer" or "el lunes", categories and accounts.
- **Soles and dollars:** "20 dólares taxi" is converted with the day's exchange rate, which can be corrected, and keeps the original amount.
- **"You can spend":** takes what you have, subtracts pending bills, debts and savings, and shows what is left per day.
- **Works offline:** everything is saved on the device first and synced later.
- **Payment reminders:** native notifications on Android and Windows before a bill is due.
- **One-page report:** balance, indicators, accounts, budget, goals and debts always fit on a single A4 sheet.
- **PIN lock:** a 4-digit PIN created once and kept with the account.
- **Free trial and activation:** 30 days free, then a one-time activation code.
- **Spanish and English:** the language is chosen in Settings or on the sign-in screen and changes instantly, report included.
- **Your data is yours:** users can export their data or delete their account from the app.

![One-page monthly report](docs/images/report.png)

## Technical highlights

- **Offline-first sync.** Data lives in IndexedDB. Changed rows are marked and sent when there is a connection; if two devices edit the same row, the latest change wins.
- **Row Level Security.** Each household can only read and write its own rows. The rules live in Postgres and are tested against a real Postgres engine (PGlite).
- **The PIN is never stored.** Only a salted PBKDF2-SHA256 hash is kept.
- **Money as integers.** Amounts are stored in cents to avoid rounding errors, and category percentages always add up to 100.
- **Pure domain layer.** Dates, debts, budgets, goals and the sentence parser are plain TypeScript functions with no interface code.
- **Translations loaded on demand.** Spanish text is the key, so the Spanish app carries no dictionary. The English one is a separate 35 KB file loaded only when English is chosen, and a test fails if any text in the code has no translation.
- **Tests.** 330 unit and component tests, plus 4 end-to-end tests. One of them fills the report with a heavy data set and checks that the PDF still has one page.

## Tech stack

- **Interface:** React 19, TypeScript 7, Vite 8, React Router 8
- **Apps:** Tauri 2 (Rust) for Android and Windows, and an installable web app (PWA)
- **Local data:** IndexedDB with Dexie
- **Cloud (optional):** Supabase with Postgres, Auth and Edge Functions
- **Tests:** Vitest, Testing Library, Playwright and PGlite

## Project structure

```
src/domain     Money, dates, statistics, debts, budgets, goals and the sentence parser
src/data       Local database, repository and sync
src/ui         Screens, components and styles
src/notify     Payment reminders on the device
src/push       Web push subscription
src/security   PIN hashing
src-tauri      Android and Windows apps (Rust)
supabase       Database migrations, email templates and Edge Functions
scripts        Builds, backups and other maintenance tasks
e2e            End-to-end tests
docs           Setup guide, sample report and images
```

## Run it locally

You need a recent version of [Node.js](https://nodejs.org).

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Without any configuration, the app runs on the device only, with no account needed.

```bash
npm test             # unit and component tests
npx playwright install chromium
npm run test:e2e     # end-to-end tests
npm run build        # production build in dist/
```

To turn on the cloud, copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The [setup guide](docs/setup.md) covers the database, emails, reminders and the Android and Windows builds.

## License

All rights reserved. You can read this code, but it has no open-source license: please do not copy, sell or redistribute it without permission.

## Credits

Finance, its name and its logo belong to this project. The fonts are Figtree and Source Serif 4.
