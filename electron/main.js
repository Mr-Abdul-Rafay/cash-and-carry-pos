// electron/main.js
const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const xlsx = require("xlsx");
const { parse } = require("csv-parse/sync");

// ---- IMPORT DATABASE FUNCTIONS ----
const {
  loginAdmin,
  addCategory,
  getCategories,
  updateCategory,
  deleteCategory,
  getCategoriesForExport,
  getProductsForExport,
  getCategoryById,
  upsertCategoryByName,
  upsertProductFromImport,
  addProduct,
  getProducts,
  updateProduct,
  deleteProduct,
  getProductByBarcodeOrName,
  saveSale,
  getAllSales,
  getSalesByDateRange,
  registerCashier,
  loginCashier,
  getAllCashiers,
  deleteCashier,
  addVendor,
  getVendors,
  getVendorById,
  updateVendor,
  deleteVendor,
  getVendorHistory,
  addVendorPayment,
  getCreditors,
  addPurchase,
  getPurchases,
  getPurchaseItems,
  getSaleDetails,
  getShopSettings,
  saveShopSettings,
  deleteSale,
} = require("./database");

const isDev = !app.isPackaged;

// --------------------------------------------------
// CREATE MAIN WINDOW
// --------------------------------------------------
function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
    },
  });

  const csp = isDev
    ? [
        "default-src 'self' http://localhost:5173",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' http://localhost:5173",
        "style-src 'self' 'unsafe-inline' http://localhost:5173",
        "img-src 'self' data: blob: http://localhost:5173",
        "font-src 'self' data: http://localhost:5173",
        "connect-src 'self' ws://localhost:5173 http://localhost:5173"
      ].join("; ")
    : [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "connect-src 'self'"
      ].join("; ");

  win.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = details.responseHeaders || {};
    responseHeaders["Content-Security-Policy"] = [csp];
    callback({ responseHeaders });
  });

  if (isDev) {
    win.loadURL("http://localhost:5173");
    win.webContents.openDevTools();
  } else {
    const indexPath = path.join(__dirname, "../frontend/dist/index.html");
    const fallbackPath = path.join(process.resourcesPath, "frontend", "dist", "index.html");
    win.loadFile(fs.existsSync(indexPath) ? indexPath : fallbackPath);
  }
}

const PRODUCT_KEY_MAP = {
  "barcode": "barcode",
  "bar code": "barcode",
  "sku": "barcode",
  "name": "name",
  "product name": "name",
  "product": "name",
  "category": "category_name",
  "category name": "category_name",
  "category_name": "category_name",
  "category id": "category_id",
  "category_id": "category_id",
  "qty": "quantity",
  "quantity": "quantity",
  "purchase price": "purchase_price",
  "purchase_price": "purchase_price",
  "cost": "purchase_price",
  "selling price": "selling_price",
  "selling_price": "selling_price",
  "price": "selling_price",
  "description": "description",
  "desc": "description"
};

const CATEGORY_KEY_MAP = {
  "id": "id",
  "name": "name",
  "category": "name",
  "category name": "name"
};

function normalizeKey(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeRow(row, map) {
  const normalized = {};
  Object.entries(row || {}).forEach(([key, value]) => {
    const mapped = map[normalizeKey(key)];
    if (!mapped) return;
    if (value === undefined || value === null || value === "") return;
    normalized[mapped] = value;
  });
  return normalized;
}

function toNumber(value) {
  if (value === undefined || value === null || value === "") return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function toInteger(value) {
  if (value === undefined || value === null || value === "") return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num)) return null;
  return num;
}

async function exportShopData() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const defaultPath = path.join(
    app.getPath("documents"),
    `shop-data-${timestamp}.xlsx`
  );

  const { canceled, filePath } = await dialog.showSaveDialog({
    title: "Export Shop Data",
    defaultPath,
    filters: [{ name: "Excel Files", extensions: ["xlsx"] }]
  });

  if (canceled || !filePath) {
    return { canceled: true };
  }

  const categories = getCategoriesForExport();
  const products = getProductsForExport();

  const categoriesSheet = xlsx.utils.json_to_sheet(
    categories.map((c) => ({
      id: c.id,
      name: c.name
    }))
  );

  const productsSheet = xlsx.utils.json_to_sheet(
    products.map((p) => ({
      barcode: p.barcode || "",
      name: p.name || "",
      category_id: p.category_id ?? "",
      category_name: p.category_name || "",
      quantity: p.quantity ?? 0,
      purchase_price: p.purchase_price ?? 0,
      selling_price: p.selling_price ?? 0,
      description: p.description || ""
    }))
  );

  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(workbook, categoriesSheet, "Categories");
  xlsx.utils.book_append_sheet(workbook, productsSheet, "Products");

  xlsx.writeFile(workbook, filePath);

  return { success: true, filePath };
}

async function importShopData() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: "Import Shop Data",
    properties: ["openFile"],
    filters: [
      { name: "Excel or CSV", extensions: ["xlsx", "csv"] }
    ]
  });

  if (canceled || !filePaths || filePaths.length === 0) {
    return { canceled: true };
  }

  const filePath = filePaths[0];
  const ext = path.extname(filePath).toLowerCase();

  let categoryRows = [];
  let productRows = [];

  if (ext === ".xlsx") {
    const workbook = xlsx.readFile(filePath);
    const categorySheetName = workbook.SheetNames.find(
      (name) => name.toLowerCase() === "categories"
    );
    const productSheetName = workbook.SheetNames.find(
      (name) => name.toLowerCase() === "products"
    );

    if (categorySheetName) {
      categoryRows = xlsx.utils.sheet_to_json(
        workbook.Sheets[categorySheetName],
        { defval: "" }
      );
    }

    if (productSheetName) {
      productRows = xlsx.utils.sheet_to_json(
        workbook.Sheets[productSheetName],
        { defval: "" }
      );
    } else if (workbook.SheetNames.length > 0) {
      productRows = xlsx.utils.sheet_to_json(
        workbook.Sheets[workbook.SheetNames[0]],
        { defval: "" }
      );
    }
  } else {
    const content = fs.readFileSync(filePath, "utf8");
    productRows = parse(content, { columns: true, skip_empty_lines: true });
  }

  let createdCategories = 0;
  let createdProducts = 0;
  let updatedProducts = 0;
  let skippedProducts = 0;

  const categoryCache = new Map();

  for (const row of categoryRows) {
    const normalized = normalizeRow(row, CATEGORY_KEY_MAP);
    const name = normalized.name ? String(normalized.name).trim() : "";
    if (!name) continue;

    const result = upsertCategoryByName(name);
    if (result.created) createdCategories += 1;
    if (result.id) categoryCache.set(name.toLowerCase(), result.id);
  }

  for (const row of productRows) {
    const normalized = normalizeRow(row, PRODUCT_KEY_MAP);
    const name = normalized.name ? String(normalized.name).trim() : "";
    if (!name) {
      skippedProducts += 1;
      continue;
    }

    const quantity = toInteger(normalized.quantity);
    if (quantity === null || quantity < 0) {
      skippedProducts += 1;
      continue;
    }

    const purchasePrice = toNumber(normalized.purchase_price);
    const sellingPrice = toNumber(normalized.selling_price);

    if (purchasePrice === null || sellingPrice === null || purchasePrice < 0 || sellingPrice < 0) {
      skippedProducts += 1;
      continue;
    }

    let categoryId = null;
    const categoryIdValue = toInteger(normalized.category_id);
    if (categoryIdValue !== null) {
      const existingCategory = getCategoryById(categoryIdValue);
      if (existingCategory) categoryId = existingCategory.id;
    }

    const categoryName = normalized.category_name
      ? String(normalized.category_name).trim()
      : "";

    if (!categoryId && categoryName) {
      const cacheKey = categoryName.toLowerCase();
      if (categoryCache.has(cacheKey)) {
        categoryId = categoryCache.get(cacheKey);
      } else {
        const result = upsertCategoryByName(categoryName);
        if (result.created) createdCategories += 1;
        categoryId = result.id;
        if (categoryId) categoryCache.set(cacheKey, categoryId);
      }
    }

    const importResult = upsertProductFromImport({
      barcode: normalized.barcode ? String(normalized.barcode).trim() : null,
      name,
      category_id: categoryId,
      quantity,
      purchase_price: purchasePrice,
      selling_price: sellingPrice,
      description: normalized.description ? String(normalized.description).trim() : ""
    });

    if (importResult.created) createdProducts += 1;
    if (importResult.updated) updatedProducts += 1;
  }

  return {
    success: true,
    filePath,
    summary: {
      createdCategories,
      createdProducts,
      updatedProducts,
      skippedProducts
    }
  };
}

// --------------------------------------------------
// IPC HANDLERS
// --------------------------------------------------
ipcMain.handle("login-admin", async (e, d) => loginAdmin(d.username, d.password));
ipcMain.handle("get-categories", async () => getCategories());
ipcMain.handle("add-category", async (e, n) => addCategory(n));
ipcMain.handle("update-category", async (e, id, n) => updateCategory(id, n));
ipcMain.handle("delete-category", async (e, id) => deleteCategory(id));

ipcMain.handle("get-products", async () => getProducts());
ipcMain.handle("add-product", async (e, p) => addProduct(p));
ipcMain.handle("update-product", async (e, p) => updateProduct(p));
ipcMain.handle("delete-product", async (e, id) => deleteProduct(id));
ipcMain.handle("get-product", async (e, input) => getProductByBarcodeOrName(input));

ipcMain.handle("save-sale", async (e, sale) => saveSale(sale));
ipcMain.handle("get-all-sales", async () => getAllSales());
ipcMain.handle("get-sales-range", async (e, range) => getSalesByDateRange(range.start, range.end));
ipcMain.handle("get-sale-details", async (e, saleId) => getSaleDetails(saleId));
ipcMain.handle("delete-sale", async (e, saleId) => deleteSale(saleId));


ipcMain.handle("register-cashier", async (e, d) => registerCashier(d.username, d.password));
ipcMain.handle("login-cashier", async (e, d) => loginCashier(d.username, d.password));
ipcMain.handle("get-cashiers", async () => getAllCashiers());
ipcMain.handle("delete-cashier", async (e, id) => deleteCashier(id));

ipcMain.handle("add-vendor", async (e, v) => addVendor(v));
ipcMain.handle("get-vendors", async () => getVendors());
ipcMain.handle("get-vendor-by-id", async (e, id) => getVendorById(id));
ipcMain.handle("update-vendor", async (e, v) => updateVendor(v));
ipcMain.handle("delete-vendor", async (e, id) => deleteVendor(id));
ipcMain.handle("get-vendor-history", async (e, id) => getVendorHistory(id));
ipcMain.handle("add-vendor-payment", async (e, d) => addVendorPayment(d));
ipcMain.handle("get-creditors", async () => getCreditors());
ipcMain.handle("add-purchase", async (e, data) => addPurchase(data));
ipcMain.handle("get-purchases", async () => getPurchases());
ipcMain.handle("get-purchase-items", async (e, id) => getPurchaseItems(id));

ipcMain.handle("get-shop-settings", async () => getShopSettings());
ipcMain.handle("save-shop-settings", async (e, s) => saveShopSettings(s));

ipcMain.handle("export-shop-data", async () => exportShopData());
ipcMain.handle("import-shop-data", async () => importShopData());

// --------------------------------------------------
// PRINT RECEIPT (FINAL, FULLY FUNCTIONAL)
// --------------------------------------------------
ipcMain.handle("print-receipt", async (event, receipt) => {
  try {
    const settings = getShopSettings() || {
      shop_name: "POS",
      address: "",
      phone: "",
      footer_note: ""
    };

    const html = `
      <html>
        <head>
          <style>
            body { font-family: 'Courier New'; font-size: 12px; margin: 0; padding: 6px; }
            .center { text-align: center; }
            hr { border-top: 1px dashed #000; margin: 4px 0; }
            table { width: 100%; border-collapse: collapse; }
            td, th { padding: 2px 0; }
            .footer { margin-top: 10px; font-size: 10px; text-align:center; }
            button { width: 100%; padding: 6px; margin-top: 12px; }
          </style>
        </head>

        <body>
          <div class="center">
            <strong>${settings.shop_name}</strong><br/>
            ${settings.address}<br/>
            ${settings.phone}<br/>
            <br/>${receipt.date}<br/>
            ${receipt.customer ? `<strong>Customer:</strong> ${receipt.customer}` : ""}
          </div>

          <hr/>

          <table>
            <tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>
            ${receipt.cart.map(i => `
              <tr>
                <td>${i.name}</td>
                <td style="text-align:center">${i.qty}</td>
                <td style="text-align:right">${i.price}</td>
                <td style="text-align:right">${i.total}</td>
              </tr>
            `).join("")}
          </table>

          <hr/>

          <table>
            <tr><td style="text-align:right">Subtotal: Rs.${receipt.total}</td></tr>

            ${
              receipt.discount > 0
                ? `
                <tr><td style="text-align:right">Discount: -Rs.${receipt.discountAmount}</td></tr>
                <tr><td style="text-align:right"><b>Total: Rs.${receipt.discountedTotal}</b></td></tr>
                `
                : `<tr><td style="text-align:right"><b>Total: Rs.${receipt.total}</b></td></tr>`
            }

            <tr><td style="text-align:right">Received: Rs.${receipt.received}</td></tr>
            <tr><td style="text-align:right">Change: Rs.${receipt.change}</td></tr>
          </table>

          <hr/>

          <div class="footer">${settings.footer_note}</div>

          <button onclick="window.print()">🖨 Print Receipt</button>
        </body>
      </html>
    `;

    const win = new BrowserWindow({
      width: 420,
      height: 650,
      autoHideMenuBar: true,
      title: "Receipt Preview",
      webPreferences: {
        nodeIntegration: true,       // ✅ allows button to work
        contextIsolation: false,     // ✅ allows window.print()
        sandbox: false,              // ✅ required for printing
        webSecurity: false           // ✅ allows data URLs
      }
    });

    win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
    win.show();

    return { success: true };
  } catch (err) {
    console.log("Print error:", err);
    return { success: false };
  }
});

// --------------------------------------------------
// APP EVENTS
// --------------------------------------------------
app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
