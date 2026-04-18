# Aaj Cash & Carry POS

Offline desktop Point of Sale system built with Electron, React, and SQLite for small retail and cash-and-carry operations.

## Overview

This project is a single-machine POS application focused on practical store workflows: product management, cashier billing, purchase entry, vendor balance tracking, sales reporting, and receipt printing. The app is packaged as a desktop application with Electron, uses React for the interface, and stores data locally in SQLite.

## Features

- Admin and cashier login
- Product and category management
- Barcode/manual product lookup
- POS checkout with discount support
- Receipt preview and printing
- Sales dashboard with filters, charts, and profit summary
- Vendor management and payment tracking
- Purchase entry with stock updates
- Creditor tracking
- Shop branding and receipt settings
- Excel/CSV import and Excel export

## Tech Stack

- Electron
- React
- Vite
- Tailwind CSS
- SQLite with `better-sqlite3`
- Recharts
- Framer Motion

## Architecture

The application uses a simple desktop architecture:

- `frontend/` contains the React renderer UI
- `electron/main.js` runs the Electron main process
- `electron/preload.js` exposes a safe IPC bridge to the renderer
- `electron/database.js` contains SQLite schema and business logic
- the SQLite database is generated locally at runtime and should not be committed

Flow:

`React UI -> preload API -> Electron IPC -> SQLite database`

## Project Structure

```text
Cashandcarry_POS/
|-- electron/
|   |-- main.js
|   |-- preload.js
|   |-- database.js
|-- frontend/
|   |-- src/
|   |-- public/
|   |-- vite.config.js
|   |-- tailwind.config.js
|-- package.json
|-- README.md
```

## Getting Started

### Prerequisites

- Node.js 18+ recommended
- npm

### Install

```bash
npm install
npm install --prefix frontend
npm install --prefix electron
npm run rebuild-native --prefix electron
```

### Run in development

```bash
npm run dev
```

### Build desktop package

```bash
npm run dist
```

## Screenshots

### Login
![Login Screen](assets/screenshots/Login%20Screen.png)

### Dashboard
![Dashboard](assets/screenshots/Dashboard.png)

### Shop Settings
![Shop Settings](assets/screenshots/Shop%20Settings.png)

### Products
![Products](assets/screenshots/Products.png)

### Categories
![Categories](assets/screenshots/Categories.png)

### POS / Cashier
![POS Cashier Screen](assets/screenshots/Pos%20Cashier%20Screen.png)

### Sales
![Sales Dashboard](assets/screenshots/Sales.png)

### Purchases
![Purchases](assets/screenshots/Purchases.png)

### Register Cashier
![Register Cashier](assets/screenshots/Register%20Cashier.png)

## Notes

- This project is designed for offline local use.
- The current student version stores credentials in plain text and should be hardened before real deployment.
- Local SQLite database files are intentionally excluded from version control.
