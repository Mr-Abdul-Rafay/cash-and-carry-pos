import { useState, useEffect } from "react";

const emptySettings = {
  shop_name: "",
  logo: "",
  address: "",
  phone: "",
  footer_note: "",
};

export default function ShopSettings({ shopSettings, setShopSettings }) {
  const [settings, setSettings] = useState(shopSettings || emptySettings);

  const [toast, setToast] = useState({ show: false, type: "", message: "" });
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // Load settings on mount
  useEffect(() => {
    const fetchSettings = async () => {
      if (shopSettings) return;
      const data = await window.api.getShopSettings();
      if (data) {
        setSettings(data);
        if (setShopSettings) setShopSettings(data);
      }
    };
    fetchSettings();
  }, [shopSettings, setShopSettings]);

  useEffect(() => {
    if (shopSettings) setSettings(shopSettings);
  }, [shopSettings]);

  // Show toast message
  const showToast = (type, message) => {
    setToast({ show: true, type, message });
    setTimeout(() => setToast({ show: false, message: "", type: "" }), 2000);
  };

  // Handle Save
  const handleSave = async () => {
    try {
      const result = await window.api.saveShopSettings(settings);
      if (result.success) {
        if (setShopSettings) setShopSettings(settings);
        showToast("success", "Settings saved successfully!");
      } else {
        showToast("error", "Failed to save settings.");
      }
    } catch (err) {
      showToast("error", "Something went wrong!");
    }
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 1024 * 1024) {
      showToast("error", "Logo too large. Please use an image under 1MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setSettings((prev) => ({ ...prev, logo: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const clearLogo = () => {
    setSettings((prev) => ({ ...prev, logo: "" }));
  };

  const handleExport = async () => {
    const exportFn = window.electronAPI?.exportShopData || window.api?.exportShopData;
    if (!exportFn) {
      showToast("error", "Export is not available.");
      return;
    }

    setIsExporting(true);
    try {
      const result = await exportFn();
      if (!result || result.canceled) return;
      if (result.success) {
        showToast("success", "Exported data to: " + result.filePath);
      } else {
        showToast("error", result.error || "Export failed.");
      }
    } catch (err) {
      showToast("error", "Export failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async () => {
    const importFn = window.electronAPI?.importShopData || window.api?.importShopData;
    if (!importFn) {
      showToast("error", "Import is not available.");
      return;
    }

    setIsImporting(true);
    try {
      const result = await importFn();
      if (!result || result.canceled) return;
      if (result.success) {
        const summary = result.summary || {};
        const createdProducts = summary.createdProducts ?? 0;
        const updatedProducts = summary.updatedProducts ?? 0;
        const createdCategories = summary.createdCategories ?? 0;
        const skippedProducts = summary.skippedProducts ?? 0;

        let message =
          "Imported " +
          createdProducts +
          " products, updated " +
          updatedProducts +
          " products, created " +
          createdCategories +
          " categories";
        if (skippedProducts > 0) {
          message += ", skipped " + skippedProducts + " rows";
        }

        showToast("success", message);
        window.dispatchEvent(new Event("shop-data-updated"));
      } else {
        showToast("error", result.error || "Import failed.");
      }
    } catch (err) {
      showToast("error", "Import failed.");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="p-8">

      {/* Toast Notification */}
      {toast.show && (
        <div
          className={`
            fixed top-5 right-5 px-5 py-3 rounded-xl shadow-xl text-white 
            animate-fadeIn 
            ${toast.type === "success" ? "bg-green-500" : "bg-red-500"}
          `}
        >
          {toast.message}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-3xl font-bold">Shop Settings</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleImport}
            disabled={isImporting || isExporting}
            className="px-4 py-2 rounded-lg bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 transition disabled:opacity-60"
          >
            {isImporting ? "Importing..." : "Import Data"}
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting || isImporting}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition disabled:opacity-60"
          >
            {isExporting ? "Exporting..." : "Export Data"}
          </button>
        </div>
      </div>

      {/* Form Container */}
      <div className="bg-white/70 p-6 rounded-2xl shadow-lg backdrop-blur-xl max-w-3xl">

        {/* LOGO */}
        <label className="block font-semibold mb-1">Shop Logo</label>
        <div className="w-full p-4 rounded-xl border mb-4 bg-white/80">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full border bg-white/70 flex items-center justify-center overflow-hidden">
              {settings.logo ? (
                <img
                  src={settings.logo}
                  alt="Shop Logo Preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs text-gray-500">No Logo</span>
              )}
            </div>

            <div className="flex-1">
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                className="w-full text-sm"
              />
              <p className="text-xs text-gray-500 mt-2">
                Recommended: square logo under 1MB.
              </p>
            </div>

            {settings.logo && (
              <button
                type="button"
                onClick={clearLogo}
                className="px-3 py-2 text-sm rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {/* SHOP NAME */}
        <label className="block font-semibold mb-1">Shop Name</label>
        <input
          type="text"
          className="w-full p-3 rounded-xl border mb-4"
          value={settings.shop_name}
          onChange={(e) =>
            setSettings({ ...settings, shop_name: e.target.value })
          }
        />

        {/* ADDRESS */}
        <label className="block font-semibold mb-1">Address</label>
        <input
          type="text"
          className="w-full p-3 rounded-xl border mb-4"
          value={settings.address}
          onChange={(e) =>
            setSettings({ ...settings, address: e.target.value })
          }
        />

        {/* PHONE */}
        <label className="block font-semibold mb-1">Phone Number</label>
        <input
          type="text"
          className="w-full p-3 rounded-xl border mb-4"
          value={settings.phone}
          onChange={(e) =>
            setSettings({ ...settings, phone: e.target.value })
          }
        />

        {/* FOOTER NOTE */}
        <label className="block font-semibold mb-1">Receipt Footer Note</label>
        <input
          type="text"
          className="w-full p-3 rounded-xl border mb-4"
          value={settings.footer_note}
          onChange={(e) =>
            setSettings({ ...settings, footer_note: e.target.value })
          }
        />

        {/* SAVE BUTTON */}
        <button
          onClick={handleSave}
          className="w-full bg-blue-600 text-white py-3 rounded-xl hover:bg-blue-700 transition mt-4"
        >
          Save Settings
        </button>
      </div>
    </div>
  );
}
