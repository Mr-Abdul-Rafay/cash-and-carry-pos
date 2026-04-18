import { useState, useEffect } from "react";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";

import Dashboard from "./pages/Dashboard";
import ShopSettings from "./pages/ShopSettings";
import Products from "./pages/Products";
import Categories from "./pages/Categories";
import Sales from "./pages/Sales";
import Cashier from "./pages/Cashier";
import RegisterCashier from "./pages/RegisterCashier";
import Cashiers from "./pages/Cashiers";
import Vendors from "./pages/Vendors";
import VendorHistory from "./pages/VendorHistory";
import Creditors from "./pages/Creditors";
import Purchases from "./pages/Purchases";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [role, setRole] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginType, setLoginType] = useState("admin");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState("dashboard");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [shopSettings, setShopSettings] = useState(null); // NEW

  const [selectedVendor, setSelectedVendor] = useState(null);

  // ------------------ FETCH SHOP SETTINGS ON LOGIN ------------------
  useEffect(() => {
    if (!isLoggedIn) return;

    async function loadSettings() {
      const settings = await window.api.getShopSettings();
      setShopSettings(settings);
    }

    loadSettings();
  }, [isLoggedIn]);

  // ------------------ LOGIN HANDLER ------------------
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (loginType === "admin") {
      const result = await window.api.loginAdmin(username, password);
      if (result.success) {
        setIsLoggedIn(true);
        setRole("admin");
        setError("");
      } else {
        setError("Invalid admin username or password");
      }
    } else {
      const user = await window.api.loginCashier({ username, password });
      if (user) {
        setIsLoggedIn(true);
        setRole("cashier");
        setUsername(user.username || username);
        setCurrentPage("cashier");
        setError("");
      } else {
        setError("Invalid cashier credentials");
      }
    }

    setLoading(false);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUsername("");
    setPassword("");
    setRole("");
    setCurrentPage("dashboard");
  };

  // ------------------ PAGE RENDER HANDLER ------------------
  const renderPage = () => {
    switch (currentPage) {
      case "dashboard":
        return <Dashboard shopSettings={shopSettings} setCurrentPage={setCurrentPage} />;

      case "shop-settings":
        return (
          <ShopSettings
            shopSettings={shopSettings}
            setShopSettings={setShopSettings}
          />
        );

      case "products":
        return <Products />;

      case "categories":
        return <Categories />;

      case "sales":
        return <Sales />;

      case "cashier":
        return <Cashier />;

      case "register-cashier":
        return <RegisterCashier />;

      case "managecashier":
        return <Cashiers />;

      // Vendors
      case "vendors":
        return (
          <Vendors
            setCurrentPage={setCurrentPage}
            setSelectedVendor={setSelectedVendor}
          />
        );

      case "vendorhistory":
        return (
          <VendorHistory
            vendor={selectedVendor}
            setCurrentPage={setCurrentPage}
          />
        );

      // Creditors
      case "creditors":
        return <Creditors />;

      case "purchases":
        return <Purchases />;

      default:
        return <Dashboard shopSettings={shopSettings} setCurrentPage={setCurrentPage} />;
    }
  };

  // ------------------ LOGIN PAGE ------------------
  if (!isLoggedIn) {
    return (
      <div className="login-shell">
        <div className="login-blob blob-1" />
        <div className="login-blob blob-2" />
        <div className="login-blob blob-3" />

        <div className="relative z-10 w-full px-6 py-12 flex items-center justify-center">
          <div className="login-card w-full max-w-5xl grid md:grid-cols-[1.05fr_0.95fr]">
            <div className="p-8 md:p-10 text-gray-800 flex flex-col justify-between gap-8">
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-blue-600/10 border border-blue-200 flex items-center justify-center shadow-sm">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-6 w-6 text-blue-600"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 7h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7z" />
                      <path d="M9 3h6v4H9z" />
                      <path d="M8 12h8" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-gray-500">
                      Premium POS
                    </p>
                    <h1 className="text-4xl font-semibold tracking-tight">POS</h1>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-lg text-gray-700">Cash &amp; Carry</p>
                </div>
              </div>

              <div className="text-sm text-gray-600">
                Smart checkout, realtime inventory, and confident sales in one place.
              </div>
            </div>

            <div className="p-8 md:p-10 bg-white/70 border-t md:border-t-0 md:border-l border-white/60 text-gray-800 shadow-lg">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-semibold">Welcome back</h2>
                  <p className="text-sm text-gray-500">Sign in to continue.</p>
                </div>
                <span className="text-xs uppercase tracking-[0.2em] text-gray-400">
                  Secure
                </span>
              </div>

              {error && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600">
                  {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-[0.2em] text-gray-500">
                    Role
                  </label>
                  <select
                    value={loginType}
                    onChange={(e) => setLoginType(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-white/80 px-4 py-3 text-sm text-gray-800 shadow-sm outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-200"
                  >
                    <option className="text-gray-900" value="admin">
                      Admin
                    </option>
                    <option className="text-gray-900" value="cashier">
                      Cashier
                    </option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-[0.2em] text-gray-500">
                    Username
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">
                      <svg
                        viewBox="0 0 24 24"
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M20 21a8 8 0 1 0-16 0" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    </span>
                    <input
                      type="text"
                      placeholder="Enter username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-white/80 py-3 pl-11 pr-4 text-sm text-gray-800 shadow-sm outline-none transition placeholder:text-gray-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-200"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-[0.2em] text-gray-500">
                    Password
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">
                      <svg
                        viewBox="0 0 24 24"
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="4" y="11" width="16" height="9" rx="2" />
                        <path d="M8 11V7a4 4 0 1 1 8 0v4" />
                      </svg>
                    </span>
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-white/80 py-3 pl-11 pr-12 text-sm text-gray-800 shadow-sm outline-none transition placeholder:text-gray-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-200"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 transition hover:text-gray-700"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <svg
                          viewBox="0 0 24 24"
                          className="h-5 w-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      ) : (
                        <svg
                          viewBox="0 0 24 24"
                          className="h-5 w-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 3l18 18" />
                          <path d="M10.58 10.58a2 2 0 0 0 2.83 2.83" />
                          <path d="M9.88 4.24A9.77 9.77 0 0 1 12 4c6.5 0 10 8 10 8a18.31 18.31 0 0 1-4.28 5.44" />
                          <path d="M6.15 6.15A18.72 18.72 0 0 0 2 12s3.5 8 10 8a9.77 9.77 0 0 0 4.12-.88" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm text-gray-500">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 bg-white text-blue-600 accent-blue-600"
                    />
                    Remember me
                  </label>
                  <span className="text-gray-400">v1.0</span>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-gradient-to-r from-emerald-300 via-sky-300 to-blue-400 py-3 text-sm font-semibold text-slate-900 shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900/40 border-t-slate-900" />
                      Logging in...
                    </span>
                  ) : (
                    "Login"
                  )}
                </button>

                <p className="text-center text-xs text-gray-400">
                  Powered by Cash &amp; Carry POS
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ------------------ ADMIN VIEW ------------------
  if (role === "admin") {
    return (
      <div className="flex h-screen overflow-hidden 
      bg-gradient-to-br from-[#dbeafe] via-white to-[#c7d2fe]">

        {/* Sidebar */}
        <Sidebar
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          onLogout={handleLogout}
          shopSettings={shopSettings}
        />

        {/* HEADER + CONTENT */}
        <div className="flex-1 flex flex-col overflow-hidden">

          {/* HEADER */}
          <Header
            title={currentPage.charAt(0).toUpperCase() + currentPage.slice(1)}
            username={username}
            role={role}
            shopSettings={shopSettings}
          />

          {/* MAIN CONTENT */}
          <main className="flex-1 p-6 overflow-auto">
            {renderPage()}
          </main>
        </div>
      </div>
    );
  }

  // ------------------ CASHIER VIEW ------------------
  if (role === "cashier") {
    return (
      <div className="min-h-screen flex flex-col
      bg-gradient-to-br from-blue-100 via-white to-blue-200">

        <Header 
          title="Cashier Panel" 
          username={username} 
          role={role} 
          shopSettings={shopSettings}
        />

        <main className="flex-1 p-6 overflow-auto">
          <Cashier />
        </main>

        <div className="bg-blue-600 text-white px-6 py-3 flex justify-end">
          <button
            onClick={handleLogout}
            className="bg-red-500 px-3 py-1 rounded hover:bg-red-600"
          >
            Logout
          </button>
        </div>
      </div>
    );
  }

  return null;
}

export default App;
