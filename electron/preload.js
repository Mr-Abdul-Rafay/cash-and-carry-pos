// electron/preload.js
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {

  // ---------------- ADMIN + CASHIER ----------------
  loginAdmin: (username, password) =>
    ipcRenderer.invoke("login-admin", { username, password }),

  registerCashier: (data) =>
    ipcRenderer.invoke("register-cashier", data),

  loginCashier: (data) =>
    ipcRenderer.invoke("login-cashier", data),

  getCashiers: () =>
    ipcRenderer.invoke("get-cashiers"),

  deleteCashier: (id) =>
    ipcRenderer.invoke("delete-cashier", id),

  // ---------------- CATEGORIES ----------------
  getCategories: () => ipcRenderer.invoke("get-categories"),
  addCategory: (name) => ipcRenderer.invoke("add-category", name),
  updateCategory: (id, name) => ipcRenderer.invoke("update-category", id, name),
  deleteCategory: (id) => ipcRenderer.invoke("delete-category", id),

  // ---------------- PRODUCTS ----------------
  getProducts: () => ipcRenderer.invoke("get-products"),
  addProduct: (product) => ipcRenderer.invoke("add-product", product),
  updateProduct: (product) => ipcRenderer.invoke("update-product", product),
  deleteProduct: (id) => ipcRenderer.invoke("delete-product", id),
  getProduct: (input) => ipcRenderer.invoke("get-product", input),

  // ---------------- SALES ----------------
  saveSale: (sale) => ipcRenderer.invoke("save-sale", sale),

  getSalesRange: (range) =>
    ipcRenderer.invoke("get-sales-range", range),

  getAllSales: () =>
    ipcRenderer.invoke("get-all-sales"),

  getSaleDetails: (saleId) =>
    ipcRenderer.invoke("get-sale-details", saleId),

  // ⭐ NOW ADDED: DELETE SALE
  deleteSale: (saleId) =>
    ipcRenderer.invoke("delete-sale", saleId),

  printReceipt: (receiptData) =>
    ipcRenderer.invoke("print-receipt", receiptData),

  // ---------------- VENDORS ----------------
  addVendor: (vendor) => ipcRenderer.invoke("add-vendor", vendor),
  getVendors: () => ipcRenderer.invoke("get-vendors"),
  getVendorById: (id) => ipcRenderer.invoke("get-vendor-by-id", id),
  updateVendor: (vendor) => ipcRenderer.invoke("update-vendor", vendor),
  deleteVendor: (id) => ipcRenderer.invoke("delete-vendor", id),
  getVendorHistory: (id) => ipcRenderer.invoke("get-vendor-history", id),
  addVendorPayment: (paymentData) =>
    ipcRenderer.invoke("add-vendor-payment", paymentData),

  // ---------------- PURCHASES ----------------
  addPurchase: (purchase) => ipcRenderer.invoke("add-purchase", purchase),
  getPurchases: () => ipcRenderer.invoke("get-purchases"),
  getPurchaseItems: (purchaseId) =>
    ipcRenderer.invoke("get-purchase-items", purchaseId),

  // ---------------- CREDITORS (COMPUTED) ----------------
  getCreditors: () => ipcRenderer.invoke("get-creditors"),

  // ---------------- SHOP SETTINGS ----------------
  getShopSettings: () =>
    ipcRenderer.invoke("get-shop-settings"),

  saveShopSettings: (settings) =>
    ipcRenderer.invoke("save-shop-settings", settings),

  exportShopData: () =>
    ipcRenderer.invoke("export-shop-data"),

  importShopData: () =>
    ipcRenderer.invoke("import-shop-data"),

});

contextBridge.exposeInMainWorld("electronAPI", {
  exportShopData: () => ipcRenderer.invoke("export-shop-data"),
  importShopData: () => ipcRenderer.invoke("import-shop-data")
});
