// electron/database.js
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const { app } = require("electron");

// Detect environment
const isDev = !app || !app.isPackaged;

// Define paths
const appDataPath = isDev
  ? __dirname
  : path.join(app.getPath("userData"), "app_data");

const dbFileName = "aaj_cash_and_carry.db";
const dbPath = path.join(appDataPath, dbFileName);

// Ensure writable location exists
if (!fs.existsSync(appDataPath)) {
  fs.mkdirSync(appDataPath, { recursive: true });
}

console.log("Using DB path:", dbPath);

// Now open database
const db = new Database(dbPath);

// --- TABLES ---
// --- VENDORS + VENDOR HISTORY TABLES ---
// --- Vendor Logs Table ---
// ---------------- SHOP SETTINGS TABLE ----------------
db.prepare(`
  CREATE TABLE IF NOT EXISTS shop_settings (
    id INTEGER PRIMARY KEY,
    shop_name TEXT,
    logo TEXT,
    address TEXT,
    phone TEXT,
    footer_note TEXT
  )
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS vendors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    contact TEXT,
    shop_name TEXT,
    address TEXT,
    opening_balance REAL DEFAULT 0,
    created_at TEXT,
    updated_at TEXT
  )
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS vendor_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vendor_id INTEGER,
    vendor_name TEXT,
    total_bill REAL,
    amount_paid REAL,
    remaining_amount REAL,
    note TEXT,
    timestamp TEXT,
    FOREIGN KEY (vendor_id) REFERENCES vendors(id)
  )
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS purchases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vendor_id INTEGER NOT NULL,
    purchase_date TEXT,
    total_amount REAL NOT NULL DEFAULT 0,
    paid_amount REAL NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    note TEXT,
    created_at TEXT,
    FOREIGN KEY (vendor_id) REFERENCES vendors(id)
  )
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS vendor_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vendor_id INTEGER NOT NULL,
    purchase_id INTEGER,
    amount REAL NOT NULL DEFAULT 0,
    payment_date TEXT,
    note TEXT,
    created_at TEXT,
    FOREIGN KEY (vendor_id) REFERENCES vendors(id),
    FOREIGN KEY (purchase_id) REFERENCES purchases(id)
  )
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS migrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE,
    applied_at TEXT
  )
`).run();

// --- VENDOR FUNCTIONS ---
const vendorBalanceQuery = `
  SELECT v.*,
         COALESCE(p.total_purchases, 0) AS total_purchases,
         COALESCE(pay.total_payments, 0) AS total_payments,
         (COALESCE(v.opening_balance, 0) + COALESCE(p.total_purchases, 0) - COALESCE(pay.total_payments, 0)) AS balance,
         CASE
           WHEN p.last_purchase_date IS NULL THEN pay.last_payment_date
           WHEN pay.last_payment_date IS NULL THEN p.last_purchase_date
           WHEN p.last_purchase_date > pay.last_payment_date THEN p.last_purchase_date
           ELSE pay.last_payment_date
         END AS last_transaction_date
  FROM vendors v
  LEFT JOIN (
    SELECT vendor_id, SUM(total_amount) AS total_purchases, MAX(purchase_date) AS last_purchase_date
    FROM purchases
    GROUP BY vendor_id
  ) p ON v.id = p.vendor_id
  LEFT JOIN (
    SELECT vendor_id, SUM(amount) AS total_payments, MAX(payment_date) AS last_payment_date
    FROM vendor_payments
    GROUP BY vendor_id
  ) pay ON v.id = pay.vendor_id
`;

function getVendorsWithBalances(vendorId) {
  const query = `
    ${vendorBalanceQuery}
    ${vendorId ? "WHERE v.id = ?" : ""}
    ORDER BY v.id DESC
  `;
  return vendorId
    ? db.prepare(query).get(vendorId)
    : db.prepare(query).all();
}

function addVendor(vendor) {
  // vendor: { name, contact, shop_name, address, opening_balance }
  const now = new Date().toISOString();
  const openingBalance = Number(vendor.opening_balance) || 0;

  const insertStmt = db.prepare(`
    INSERT INTO vendors (name, contact, shop_name, address, opening_balance, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const result = insertStmt.run(
    vendor.name,
    vendor.contact || null,
    vendor.shop_name || null,
    vendor.address || null,
    openingBalance,
    now,
    now
  );

  return { id: result.lastInsertRowid, ...vendor, opening_balance: openingBalance, created_at: now };
}

function getVendors() {
  return getVendorsWithBalances();
}

function getVendorById(id) {
  return getVendorsWithBalances(id);
}

function updateVendor(vendor) {
  const now = new Date().toISOString();
  const existing = getVendorById(vendor.id);
  if (!existing) throw new Error("Vendor not found");

  const openingBalance = Number(vendor.opening_balance) || 0;

  db.prepare(`
    UPDATE vendors
    SET name = ?, contact = ?, shop_name = ?, address = ?,
        opening_balance = ?, updated_at = ?
    WHERE id = ?
  `).run(
    vendor.name,
    vendor.contact || null,
    vendor.shop_name || null,
    vendor.address || null,
    openingBalance,
    now,
    vendor.id
  );

  return { success: true };
}

function deleteVendor(id) {
  db.prepare(`DELETE FROM purchase_items WHERE purchase_id IN (SELECT id FROM purchases WHERE vendor_id = ?)`).run(id);
  db.prepare(`DELETE FROM purchases WHERE vendor_id = ?`).run(id);
  db.prepare(`DELETE FROM vendor_payments WHERE vendor_id = ?`).run(id);
  db.prepare(`DELETE FROM vendor_history WHERE vendor_id = ?`).run(id);
  db.prepare(`DELETE FROM vendors WHERE id = ?`).run(id);
  return { success: true };
}

function getVendorHistory(vendorId) {
  return db.prepare(`
    SELECT 'purchase' AS type,
           id,
           purchase_date AS date,
           total_amount AS amount,
           paid_amount,
           payment_status,
           note
    FROM purchases
    WHERE vendor_id = ?
    UNION ALL
    SELECT 'payment' AS type,
           id,
           payment_date AS date,
           amount,
           NULL AS paid_amount,
           NULL AS payment_status,
           note
    FROM vendor_payments
    WHERE vendor_id = ?
    ORDER BY date DESC
  `).all(vendorId, vendorId);
}

db.prepare(`
  CREATE TABLE IF NOT EXISTS admin (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT
  )
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE
  )
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    barcode TEXT UNIQUE,
    name TEXT,
    category_id INTEGER,
    quantity INTEGER DEFAULT 0,
    purchase_price REAL,
    selling_price REAL,
    description TEXT,
    FOREIGN KEY (category_id) REFERENCES categories(id)
  )
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS purchase_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    purchase_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT,
    quantity INTEGER NOT NULL DEFAULT 0,
    purchase_price REAL NOT NULL DEFAULT 0,
    line_total REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (purchase_id) REFERENCES purchases(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  )
`).run();

// --- CASHIERS TABLE --- (UPDATED WITH CORRECT COLUMNS)
db.prepare(`
  CREATE TABLE IF NOT EXISTS cashiers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT
  )
`).run();

// --- SALES TABLES ---
db.prepare(`
  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT,
    total REAL,
    received REAL,
    change REAL,
    customer_name TEXT DEFAULT 'Walk-in Customer'
  )
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id INTEGER,
    product_id INTEGER,
    product_name TEXT,
    quantity INTEGER,
    price REAL,
    total REAL,
    FOREIGN KEY(sale_id) REFERENCES sales(id)
  )
`).run();

// --- MIGRATIONS ---
function hasMigration(name) {
  return !!db.prepare("SELECT 1 FROM migrations WHERE name = ?").get(name);
}

function recordMigration(name) {
  db.prepare("INSERT INTO migrations (name, applied_at) VALUES (?, ?)")
    .run(name, new Date().toISOString());
}

function runMigration(name, migrateFn) {
  if (hasMigration(name)) return;
  try {
    db.prepare("BEGIN TRANSACTION").run();
    migrateFn();
    recordMigration(name);
    db.prepare("COMMIT").run();
  } catch (err) {
    db.prepare("ROLLBACK").run();
    console.error("Migration failed:", name, err);
  }
}

runMigration("vendor_purchases_refactor_v1", () => {
  const vendorColumns = db.prepare("PRAGMA table_info(vendors)").all();
  const vendorColumnNames = vendorColumns.map((col) => col.name);

  if (!vendorColumnNames.includes("opening_balance")) {
    db.prepare("ALTER TABLE vendors ADD COLUMN opening_balance REAL DEFAULT 0").run();
  }

  // Set opening balance to 0 for all vendors
  db.prepare("UPDATE vendors SET opening_balance = 0 WHERE opening_balance IS NULL").run();

  // Migrate historical totals into purchases + payments (one-time)
  const vendors = db.prepare("SELECT * FROM vendors").all();
  const insertPurchase = db.prepare(`
    INSERT INTO purchases (vendor_id, purchase_date, total_amount, paid_amount, payment_status, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertPayment = db.prepare(`
    INSERT INTO vendor_payments (vendor_id, purchase_id, amount, payment_date, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  vendors.forEach((vendor) => {
    const total = Number(vendor.total_bill || 0);
    const paid = Number(vendor.amount_paid || 0);
    if (total <= 0 && paid <= 0) return;

    const purchaseDate = vendor.created_at || new Date().toISOString();
    const paidClamped = Math.min(Math.max(paid, 0), Math.max(total, 0));
    const status =
      paidClamped >= total && total > 0
        ? "paid"
        : paidClamped > 0
          ? "partial"
          : "unpaid";

    const purchaseResult = insertPurchase.run(
      vendor.id,
      purchaseDate,
      total,
      paidClamped,
      status,
      "Initial migration",
      purchaseDate
    );

    if (paidClamped > 0) {
      insertPayment.run(
        vendor.id,
        purchaseResult.lastInsertRowid,
        paidClamped,
        purchaseDate,
        "Initial payment migration",
        purchaseDate
      );
    }
  });
});

// ✅ Auto-migrate: ensure 'quantity' column exists even in older DBs
try {
  const columns = db.prepare("PRAGMA table_info(products)").all();
  const hasQuantity = columns.some(col => col.name === "quantity");
  if (!hasQuantity) {
    db.prepare("ALTER TABLE products ADD COLUMN quantity INTEGER DEFAULT 0").run();
    console.log("✅ Added 'quantity' column to products table automatically.");
  }
} catch (err) {
  console.error("❌ Error checking/adding quantity column:", err);
}

// ✅ Auto-migrate: Check and update cashiers table structure
try {
  const cashierColumns = db.prepare("PRAGMA table_info(cashiers)").all();
  const columnNames = cashierColumns.map(col => col.name);
  
  // Remove any columns that shouldn't be there
  if (columnNames.includes('name')) {
    // Create temporary table without the 'name' column
    db.prepare(`
      CREATE TABLE IF NOT EXISTS cashiers_temp (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT
      )
    `).run();
    
    // Copy data from old table to new table
    db.prepare(`
      INSERT INTO cashiers_temp (id, username, password)
      SELECT id, username, password FROM cashiers
    `).run();
    
    // Drop old table and rename new table
    db.prepare("DROP TABLE cashiers").run();
    db.prepare("ALTER TABLE cashiers_temp RENAME TO cashiers").run();
    console.log("✅ Updated cashiers table structure.");
  }
} catch (err) {
  console.error("❌ Error updating cashiers table:", err);
}

// --- UPDATE SALES TABLE FOR DISCOUNT SUPPORT ---
try {
  const salesColumns = db.prepare("PRAGMA table_info(sales)").all();
  const salesColumnNames = salesColumns.map(col => col.name);
  
  // Add discount columns if they don't exist
  if (!salesColumnNames.includes('discount')) {
    db.prepare("ALTER TABLE sales ADD COLUMN discount REAL DEFAULT 0").run();
    console.log("✅ Added 'discount' column to sales table");
  }
  
  if (!salesColumnNames.includes('discount_amount')) {
    db.prepare("ALTER TABLE sales ADD COLUMN discount_amount REAL DEFAULT 0").run();
    console.log("✅ Added 'discount_amount' column to sales table");
  }
  
  if (!salesColumnNames.includes('discounted_total')) {
    db.prepare("ALTER TABLE sales ADD COLUMN discounted_total REAL DEFAULT 0").run();
    console.log("✅ Added 'discounted_total' column to sales table");
  }
  
  if (!salesColumnNames.includes('note')) {
    db.prepare("ALTER TABLE sales ADD COLUMN note TEXT DEFAULT ''").run();
    console.log("✅ Added 'note' column to sales table");
  }
} catch (err) {
  console.error("❌ Error updating sales table structure:", err);
}

// Default admin
const admin = db.prepare("SELECT * FROM admin WHERE username=?").get("admin");
if (!admin) {
  db.prepare("INSERT INTO admin (username, password) VALUES (?, ?)").run("admin", "1234");
  console.log("✅ Default admin created: username=admin, password=1234");
}

// --- CATEGORY FUNCTIONS ---
function addCategory(name) {
  const stmt = db.prepare("INSERT INTO categories (name) VALUES (?)");
  const result = stmt.run(name);
  return { id: result.lastInsertRowid, name };
}

function getCategories() {
  return db.prepare("SELECT * FROM categories ORDER BY id DESC").all();
}

function updateCategory(id, name) {
  db.prepare("UPDATE categories SET name=? WHERE id=?").run(name, id);
  return { success: true };
}

function deleteCategory(id) {
  db.prepare("DELETE FROM categories WHERE id=?").run(id);
  return { success: true };
}

// --- EXPORT/IMPORT HELPERS ---
function getCategoriesForExport() {
  return db.prepare("SELECT * FROM categories ORDER BY id ASC").all();
}

function getProductsForExport() {
  return db.prepare(`
    SELECT p.*, c.name AS category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    ORDER BY p.id ASC
  `).all();
}

function getCategoryById(id) {
  return db.prepare("SELECT * FROM categories WHERE id = ?").get(id);
}

function upsertCategoryByName(name) {
  if (!name) return { id: null, created: false };
  const trimmed = String(name).trim();
  if (!trimmed) return { id: null, created: false };

  const existing = db
    .prepare("SELECT id, name FROM categories WHERE lower(name) = lower(?)")
    .get(trimmed);

  if (existing) {
    return { id: existing.id, created: false };
  }

  const result = db.prepare("INSERT INTO categories (name) VALUES (?)").run(trimmed);
  return { id: result.lastInsertRowid, created: true };
}

function getProductByNameAndCategory(name, categoryId) {
  if (categoryId === null || categoryId === undefined || categoryId === "") {
    return db
      .prepare("SELECT * FROM products WHERE lower(name) = lower(?) AND category_id IS NULL")
      .get(name);
  }

  return db
    .prepare("SELECT * FROM products WHERE lower(name) = lower(?) AND category_id = ?")
    .get(name, categoryId);
}

function upsertProductFromImport(product) {
  const barcode = product.barcode && String(product.barcode).trim() !== ""
    ? String(product.barcode).trim()
    : null;

  let existing = null;
  if (barcode) {
    existing = db.prepare("SELECT * FROM products WHERE barcode = ?").get(barcode);
  } else if (product.name) {
    existing = getProductByNameAndCategory(product.name, product.category_id);
  }

  if (existing) {
    db.prepare(`
      UPDATE products
      SET barcode = ?,
          name = ?,
          category_id = ?,
          quantity = ?,
          purchase_price = ?,
          selling_price = ?,
          description = ?
      WHERE id = ?
    `).run(
      barcode,
      product.name,
      product.category_id,
      product.quantity,
      product.purchase_price,
      product.selling_price,
      product.description,
      existing.id
    );

    return { id: existing.id, created: false, updated: true };
  }

  const result = db.prepare(`
    INSERT INTO products (barcode, name, category_id, quantity, purchase_price, selling_price, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    barcode,
    product.name,
    product.category_id,
    product.quantity,
    product.purchase_price,
    product.selling_price,
    product.description
  );

  return { id: result.lastInsertRowid, created: true, updated: false };
}

// --- PRODUCT FUNCTIONS ---
function addProduct(product) {
  // If barcode is empty, store it as NULL
  if (!product.barcode || product.barcode.trim() === "") {
    product.barcode = null;
  }

  try {
    const stmt = db.prepare(`
      INSERT INTO products (barcode, name, category_id, quantity, purchase_price, selling_price, description)
      VALUES (@barcode, @name, @category_id, @quantity, @purchase_price, @selling_price, @description)
    `);
    const result = stmt.run(product);
    return { id: result.lastInsertRowid, ...product };
  } catch (err) {
    if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
      throw new Error(`Barcode '${product.barcode}' already exists.`);
    }
    throw err;
  }
}

function getProducts() {
  const query = `
    SELECT p.*, c.name AS category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    ORDER BY p.id DESC
  `;
  return db.prepare(query).all();
}

function updateProduct(product) {
  // Treat empty or whitespace-only barcode as NULL
  if (!product.barcode || product.barcode.trim() === "") {
    product.barcode = null;
  }

  try {
    // Check for duplicate barcode (excluding current product)
    if (product.barcode) {
      const existing = db
        .prepare(`SELECT id FROM products WHERE barcode = ? AND id != ?`)
        .get(product.barcode, product.id);

      if (existing) {
        throw new Error(`Barcode '${product.barcode}' already exists for another product.`);
      }
    }

    const stmt = db.prepare(`
      UPDATE products
      SET barcode=@barcode,
          name=@name,
          category_id=@category_id,
          quantity=@quantity,
          purchase_price=@purchase_price,
          selling_price=@selling_price,
          description=@description
      WHERE id=@id
    `);
    stmt.run(product);
    return { success: true };
  } catch (err) {
    if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
      throw new Error(`Barcode '${product.barcode}' already exists.`);
    }
    throw err;
  }
}

function deleteProduct(id) {
  db.prepare("DELETE FROM products WHERE id=?").run(id);
  return { success: true };
}

function loginAdmin(username, password) {
  const result = db.prepare("SELECT * FROM admin WHERE username=? AND password=?").get(username, password);
  return result ? { success: true, admin: result } : { success: false, message: "Invalid credentials" };
}

// --- BILLING / FETCH PRODUCTS ---
function getProductByBarcodeOrName(input) {
  try {
    const stmt = db.prepare(`SELECT * FROM products WHERE barcode = ? OR name LIKE ?`);
    const row = stmt.get(input, `%${input}%`);
    return row || null;
  } catch (err) {
    console.error("Error fetching product:", err);
    throw err;
  }
}

// --- UPDATED SALES FUNCTION WITH DISCOUNT SUPPORT ---
function saveSale(saleData) {
  return new Promise((resolve, reject) => {
    const { 
      cart, 
      total, 
      discount = 0, 
      discountAmount = 0, 
      discountedTotal, 
      received, 
      change, 
      customer,
      note = "" 
    } = saleData;
    
    const date = new Date().toISOString();
    const finalTotal = discountedTotal || total;

    try {
      // Start transaction
      db.prepare("BEGIN TRANSACTION").run();

      // Insert sale record with discount fields
      const saleStmt = db.prepare(`
        INSERT INTO sales (
          date, total, discount, discount_amount, discounted_total, 
          received, change, customer_name, note
        ) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      const saleResult = saleStmt.run(
        date, 
        total, 
        discount, 
        discountAmount, 
        finalTotal,
        received, 
        change, 
        customer || 'Walk-in Customer',
        note
      );
      
      const saleId = saleResult.lastInsertRowid;

      // Prepare sale items statement
      const saleItemStmt = db.prepare(`
        INSERT INTO sale_items (sale_id, product_id, product_name, quantity, price, total) 
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      // Prepare product update statement
      const updateProductStmt = db.prepare(`
        UPDATE products SET quantity = quantity - ? WHERE id = ?
      `);

      // Validate stock before mutating anything.
      for (const item of cart) {
        const requestedQuantity = Number(item.quantity) || 0;
        if (!item.id || requestedQuantity <= 0) {
          throw new Error(`Invalid quantity for ${item.name || "product"}`);
        }

        const product = db
          .prepare("SELECT id, name, quantity FROM products WHERE id = ?")
          .get(item.id);

        if (!product) {
          throw new Error(`Product not found: ${item.name || item.id}`);
        }

        if (Number(product.quantity) < requestedQuantity) {
          throw new Error(
            `Insufficient stock for ${product.name}. Available: ${product.quantity}, requested: ${requestedQuantity}`
          );
        }
      }

      // Insert sale items and update product quantities
      for (const item of cart) {
        // Insert sale item
        saleItemStmt.run(
          saleId,
          item.id,
          item.name,
          item.quantity,
          item.selling_price,
          item.quantity * item.selling_price
        );

        // Deduct stock
        updateProductStmt.run(item.quantity, item.id);
      }

      // Commit transaction
      db.prepare("COMMIT").run();
      
      resolve({ success: true, saleId });

    } catch (err) {
      // Rollback on error
      db.prepare("ROLLBACK").run();
      console.error("Error saving sale:", err);
      reject(err);
    }
  });
}

// --- UPDATED SALES REPORT FUNCTIONS ---
function getAllSales() {
  const query = `
    SELECT s.*, 
           (SELECT SUM(quantity) FROM sale_items WHERE sale_id = s.id) AS total_items,
           (SELECT SUM((si.price - p.purchase_price) * si.quantity) 
            FROM sale_items si 
            JOIN products p ON si.product_id = p.id 
            WHERE si.sale_id = s.id) AS total_profit
    FROM sales s
    ORDER BY s.date DESC
  `;
  return db.prepare(query).all();
}

function getSalesByDateRange(start, end) {
  const query = `
    SELECT s.*, 
           (SELECT SUM(quantity) FROM sale_items WHERE sale_id = s.id) AS total_items,
           (SELECT SUM((si.price - p.purchase_price) * si.quantity) 
            FROM sale_items si 
            JOIN products p ON si.product_id = p.id 
            WHERE si.sale_id = s.id) AS total_profit
    FROM sales s
    WHERE date BETWEEN ? AND ?
    ORDER BY s.date DESC
  `;
  return db.prepare(query).all(start, end);
}

function getSales() {
  const query = `
    SELECT s.*, 
           COUNT(si.id) as items_count,
           GROUP_CONCAT(si.product_name) as product_names
    FROM sales s
    LEFT JOIN sale_items si ON s.id = si.sale_id
    GROUP BY s.id
    ORDER BY s.date DESC
  `;
  return db.prepare(query).all();
}

// --- UPDATED GET SALE DETAILS ---
function getSaleDetails(saleId) {
  const sale = db.prepare("SELECT * FROM sales WHERE id = ?").get(saleId);
  const items = db.prepare("SELECT * FROM sale_items WHERE sale_id = ?").all(saleId);
  return { sale, items };
}

// --- CASHIER FUNCTIONS (FIXED) ---
function registerCashier(username, password) {
  try {
    const stmt = db.prepare("INSERT INTO cashiers (username, password) VALUES (?, ?)");
    const result = stmt.run(username, password);
    return Promise.resolve({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    return Promise.reject(err);
  }
}

function loginCashier(username, password) {
  try {
    const stmt = db.prepare("SELECT * FROM cashiers WHERE username = ? AND password = ?");
    const row = stmt.get(username, password);
    return Promise.resolve(row || null);
  } catch (err) {
    return Promise.reject(err);
  }
}

// Get all cashiers (FIXED - using correct columns)
function getAllCashiers() {
  try {
    const rows = db.prepare(`SELECT id, username FROM cashiers ORDER BY id DESC`).all();
    return rows;
  } catch (err) {
    throw err;
  }
}

// Delete a cashier
function deleteCashier(id) {
  try {
    const stmt = db.prepare(`DELETE FROM cashiers WHERE id = ?`);
    stmt.run(id);
    return { success: true };
  } catch (err) {
    throw err;
  }
}

// --- PURCHASES + PAYMENTS ---
function addPurchase(purchaseData) {
  const {
    vendor_id,
    purchase_date,
    total_amount,
    paid_amount,
    payment_status,
    note,
    items
  } = purchaseData || {};

  const vendor = getVendorById(vendor_id);
  if (!vendor) throw new Error("Vendor not found");

  const lineItems = Array.isArray(items) ? items : [];
  if (lineItems.length === 0) throw new Error("Purchase items are required");

  const now = new Date().toISOString();
  const purchaseDate = purchase_date || now;

  let computedTotal = 0;
  lineItems.forEach((item) => {
    const quantity = Number(item.quantity);
    const price = Number(item.purchase_price) || 0;
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new Error("Invalid purchase quantity");
    }
    computedTotal += quantity * price;
  });

  const totalAmount = total_amount !== undefined && total_amount !== null
    ? Number(total_amount) || 0
    : computedTotal;

  const paidAmount = Number(paid_amount) || 0;
  if (totalAmount < 0 || paidAmount < 0 || paidAmount > totalAmount) {
    throw new Error("Invalid purchase amounts");
  }

  const status = payment_status
    || (paidAmount >= totalAmount && totalAmount > 0
      ? "paid"
      : paidAmount > 0
        ? "partial"
        : "unpaid");

  const insertPurchase = db.prepare(`
    INSERT INTO purchases (vendor_id, purchase_date, total_amount, paid_amount, payment_status, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertItem = db.prepare(`
    INSERT INTO purchase_items (purchase_id, product_id, product_name, quantity, purchase_price, line_total)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const updateStock = db.prepare(`UPDATE products SET quantity = quantity + ? WHERE id = ?`);
  const updatePurchasePrice = db.prepare(`UPDATE products SET purchase_price = ? WHERE id = ?`);
  const insertPayment = db.prepare(`
    INSERT INTO vendor_payments (vendor_id, purchase_id, amount, payment_date, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  try {
    db.prepare("BEGIN TRANSACTION").run();
    const purchaseResult = insertPurchase.run(
      vendor_id,
      purchaseDate,
      totalAmount,
      paidAmount,
      status,
      note || null,
      now
    );

    lineItems.forEach((item) => {
      const productId = Number(item.product_id);
      const quantity = Number(item.quantity);
      const price = Number(item.purchase_price) || 0;
      if (!productId || !Number.isInteger(quantity) || quantity <= 0 || price < 0) {
        throw new Error("Invalid purchase item");
      }

      const product = db.prepare("SELECT id, name FROM products WHERE id = ?").get(productId);
      if (!product) {
        throw new Error("Product not found for purchase item");
      }

      insertItem.run(
        purchaseResult.lastInsertRowid,
        productId,
        product.name,
        quantity,
        price,
        quantity * price
      );

      updateStock.run(quantity, productId);
      updatePurchasePrice.run(price, productId);
    });

    if (paidAmount > 0) {
      insertPayment.run(
        vendor_id,
        purchaseResult.lastInsertRowid,
        paidAmount,
        purchaseDate,
        "Purchase payment",
        now
      );
    }

    db.prepare("COMMIT").run();
    return { success: true, purchase_id: purchaseResult.lastInsertRowid };
  } catch (err) {
    db.prepare("ROLLBACK").run();
    throw err;
  }
}

function getPurchases() {
  return db.prepare(`
    SELECT p.*,
           v.name AS vendor_name,
           COALESCE(SUM(pi.quantity), 0) AS total_items
    FROM purchases p
    LEFT JOIN vendors v ON p.vendor_id = v.id
    LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
    GROUP BY p.id
    ORDER BY p.purchase_date DESC
  `).all();
}

function getPurchaseItems(purchaseId) {
  return db.prepare(`
    SELECT * FROM purchase_items
    WHERE purchase_id = ?
    ORDER BY id ASC
  `).all(purchaseId);
}

function addVendorPayment(paymentData) {
  const { vendor_id, amount, note, payment_date, purchase_id } = paymentData;
  const vendor = getVendorById(vendor_id);
  if (!vendor) throw new Error("Vendor not found");

  const paymentAmount = Number(amount) || 0;
  if (paymentAmount <= 0) throw new Error("Invalid payment amount");

  db.prepare(`
    INSERT INTO vendor_payments (vendor_id, purchase_id, amount, payment_date, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    vendor_id,
    purchase_id || null,
    paymentAmount,
    payment_date || new Date().toISOString(),
    note || "Payment",
    new Date().toISOString()
  );

  return { success: true };
}

function getCreditors() {
  return db.prepare(`
    SELECT *
    FROM (
      ${vendorBalanceQuery}
    )
    WHERE balance > 0
    ORDER BY balance DESC
  `).all();
}
// ---------------- SHOP SETTINGS FUNCTIONS ----------------

// Get settings (only 1 row expected)
function getShopSettings() {
  return db.prepare(`SELECT * FROM shop_settings WHERE id = 1`).get();
}

// Save or update settings
function saveShopSettings(settings) {
  const existing = getShopSettings();

  if (existing) {
    // Update existing row
    db.prepare(`
      UPDATE shop_settings
      SET shop_name = ?, logo = ?, address = ?, phone = ?, footer_note = ?
      WHERE id = 1
    `).run(
      settings.shop_name,
      settings.logo,
      settings.address,
      settings.phone,
      settings.footer_note
    );
  } else {
    // Insert new settings row
    db.prepare(`
      INSERT INTO shop_settings (id, shop_name, logo, address, phone, footer_note)
      VALUES (1, ?, ?, ?, ?, ?)
    `).run(
      settings.shop_name,
      settings.logo,
      settings.address,
      settings.phone,
      settings.footer_note
    );
  }

  return { success: true };
}
// --- DELETE SALE (WORLD-CLASS, SAFE, RESTORES STOCK) ---
function deleteSale(saleId) {
  try {
    db.prepare("BEGIN TRANSACTION").run();

    // 1️⃣ Get sale items
    const items = db.prepare(
      "SELECT product_id, quantity FROM sale_items WHERE sale_id = ?"
    ).all(saleId);

    // 2️⃣ Restore product stock (reverse sale effect)
    const restoreStmt = db.prepare(
      "UPDATE products SET quantity = quantity + ? WHERE id = ?"
    );

    items.forEach(item => {
      restoreStmt.run(item.quantity, item.product_id);
    });

    // 3️⃣ Delete sale items
    db.prepare("DELETE FROM sale_items WHERE sale_id = ?").run(saleId);

    // 4️⃣ Delete sale record
    db.prepare("DELETE FROM sales WHERE id = ?").run(saleId);

    db.prepare("COMMIT").run();

    return { success: true };
  } catch (err) {
    db.prepare("ROLLBACK").run();
    console.error("❌ Error deleting sale:", err);
    return { success: false, error: err.message };
  }
}


module.exports = {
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
  getSales,
  getSaleDetails,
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
  addPurchase,
  getPurchases,
  getPurchaseItems,
  addVendorPayment,
  getCreditors,
  getShopSettings,
  saveShopSettings,
  deleteSale,
};
