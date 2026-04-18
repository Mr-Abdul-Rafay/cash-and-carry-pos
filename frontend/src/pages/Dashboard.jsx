import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";

const statCards = [
  { key: "todaySales", label: "Today's Sales", icon: "Rs" },
  { key: "totalProducts", label: "Total Products", icon: "Box" },
  { key: "lowStock", label: "Low Stock Items", icon: "Alert" },
  { key: "vendors", label: "Vendors", icon: "Store" },
  { key: "creditors", label: "Creditors", icon: "Wallet" },
];

const iconMap = {
  Rs: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 4h8a4 4 0 0 1 0 8H6z" />
      <path d="M6 12h7a4 4 0 0 1 0 8H6z" />
    </svg>
  ),
  Box: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M21 7l-9 5-9-5" />
      <path d="M3 7l9-4 9 4v10l-9 4-9-4z" />
      <path d="M12 12v9" />
    </svg>
  ),
  Alert: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
      <path d="M10.29 3.86l-7.4 12.82A2 2 0 0 0 4.6 20h14.8a2 2 0 0 0 1.71-3.32l-7.4-12.82a2 2 0 0 0-3.42 0z" />
    </svg>
  ),
  Store: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M3 9l2-5h14l2 5" />
      <path d="M4 9h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
      <path d="M9 22V12h6v10" />
    </svg>
  ),
  Wallet: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M3 7h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3z" />
      <path d="M3 7V5a2 2 0 0 1 2-2h12" />
      <circle cx="17" cy="12" r="1.5" />
    </svg>
  ),
};

export default function Dashboard({ setCurrentPage }) {
  const [stats, setStats] = useState({
    todaySales: 0,
    totalProducts: 0,
    lowStock: 0,
    vendors: 0,
    creditors: 0,
  });
  const [recentSales, setRecentSales] = useState([]);
  const [toast, setToast] = useState(null);
  const [busyAction, setBusyAction] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadStats() {
      try {
        const [products, vendors, creditors, sales] = await Promise.all([
          window.api.getProducts?.() || [],
          window.api.getVendors?.() || [],
          window.api.getCreditors?.() || [],
          window.api.getAllSales?.() || [],
        ]);

        if (!mounted) return;

        const todayKey = new Date().toISOString().slice(0, 10);
        const todaySales = (sales || []).reduce((sum, sale) => {
          const dateKey = String(sale.date || "").slice(0, 10);
          if (dateKey !== todayKey) return sum;
          const value = Number(sale.discounted_total ?? sale.total ?? 0);
          return sum + (Number.isFinite(value) ? value : 0);
        }, 0);

        const lowStock = (products || []).filter((p) => Number(p.quantity) <= 5).length;

        setStats({
          todaySales,
          totalProducts: products?.length || 0,
          lowStock,
          vendors: vendors?.length || 0,
          creditors: creditors?.length || 0,
        });

        setRecentSales((sales || []).slice(0, 5));
      } catch (err) {
        console.error("Dashboard stats error", err);
      }
    }

    loadStats();
    return () => {
      mounted = false;
    };
  }, []);

  const actionButtons = useMemo(
    () => [
      {
        key: "add-product",
        label: "Add Product",
        action: () => setCurrentPage?.("products"),
        primary: true,
      },
      {
        key: "open-pos",
        label: "Open POS",
        action: () => setCurrentPage?.("cashier"),
      },
      {
        key: "import-products",
        label: "Import Products",
        action: async () => {
          const fn = window.electronAPI?.importShopData || window.api?.importShopData;
          if (!fn) return;
          setBusyAction("import");
          const result = await fn();
          if (result?.success) {
            setToast({ type: "success", message: "Import completed." });
          }
          setBusyAction("");
        },
      },
      {
        key: "export-data",
        label: "Export Data",
        action: async () => {
          const fn = window.electronAPI?.exportShopData || window.api?.exportShopData;
          if (!fn) return;
          setBusyAction("export");
          const result = await fn();
          if (result?.success) {
            setToast({ type: "success", message: "Export saved." });
          }
          setBusyAction("");
        },
      },
    ],
    [setCurrentPage]
  );

  return (
    <div
      className="
        w-full h-full 
        p-6 md:p-8 
        relative 
        overflow-hidden 
        bg-gradient-to-br from-blue-100 via-white to-purple-100
      "
    >
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 rounded-lg px-4 py-2 text-sm shadow ${
            toast.type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="max-w-6xl mx-auto space-y-6">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-3xl font-bold text-gray-800">POS Control Center</h1>
          <p className="text-sm text-gray-600">
            Track your store performance and act quickly.
          </p>
        </motion.div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {statCards.map((card) => (
            <div
              key={card.key}
              className="rounded-2xl bg-white/70 backdrop-blur-xl border border-white/60 shadow-md p-4 hover:shadow-lg transition"
            >
              <div className="flex items-center justify-between text-blue-600">
                <span className="text-sm font-semibold">{card.label}</span>
                <span className="rounded-full bg-blue-50 p-2 text-blue-600">
                  {iconMap[card.icon]}
                </span>
              </div>
              <div className="mt-4 text-2xl font-semibold text-gray-900">
                {card.key === "todaySales"
                  ? `Rs. ${stats[card.key].toFixed(0)}`
                  : stats[card.key]}
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-2xl bg-white/70 backdrop-blur-xl border border-white/60 shadow-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">Quick Actions</h2>
                <p className="text-xs text-gray-500">
                  Jump into the most common workflows.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {actionButtons.map((btn) => (
                <button
                  key={btn.key}
                  onClick={btn.action}
                  disabled={busyAction && !btn.primary}
                  className={`rounded-xl px-4 py-3 text-sm font-semibold shadow-sm transition ${
                    btn.primary
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
                  } ${busyAction && !btn.primary ? "opacity-60" : ""}`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white/70 backdrop-blur-xl border border-white/60 shadow-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">Recent Sales</h2>
                <p className="text-xs text-gray-500">Latest 5 entries.</p>
              </div>
            </div>

            {recentSales.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 p-4 text-sm text-gray-500">
                No sales recorded yet.
              </div>
            ) : (
              <ul className="space-y-3 text-sm">
                {recentSales.map((sale) => (
                  <li
                    key={sale.id}
                    className="flex items-center justify-between rounded-xl bg-white/70 px-3 py-2 shadow-sm"
                  >
                    <div>
                      <p className="font-medium text-gray-800">
                        {sale.customer_name || "Walk-in"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {String(sale.date || "").slice(0, 16).replace("T", " ")}
                      </p>
                    </div>
                    <span className="font-semibold text-gray-800">
                      Rs. {Number(sale.discounted_total ?? sale.total ?? 0).toFixed(0)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
