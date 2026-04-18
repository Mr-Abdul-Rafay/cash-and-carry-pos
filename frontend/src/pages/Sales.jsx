import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

function Sales() {
  const [sales, setSales] = useState([]);
  const [filter, setFilter] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });
  const [summary, setSummary] = useState({ 
    totalSales: 0, 
    totalDiscountedSales: 0,
    totalDiscounts: 0,
    totalItems: 0, 
    totalProfit: 0, 
    profitPercentage: 0 
  });
  const [chartData, setChartData] = useState([]);
  const [chartType, setChartType] = useState("sales"); // "sales" or "profit"
  const [selectedSale, setSelectedSale] = useState(null);
  const [showSaleDetails, setShowSaleDetails] = useState(false);
  const [toast, setToast] = useState({ show: false, type: "", message: "" });

  const showToast = (message, type = "success") => {
  setToast({ show: true, type, message });
  setTimeout(() => setToast({ show: false, message: "", type: "" }), 2000);
};


  useEffect(() => {
    if (filter !== "custom") {
      loadSales();
    }
  }, [filter]);

  const loadSales = async (range = null) => {
    let data = [];

    try {
      const now = new Date();
      
      if (filter === "all") {
        data = await window.api.getAllSales();
      } else if (filter === "today") {
        const start = new Date(now);
        start.setHours(0, 0, 0, 0);
        const end = new Date(now);
        end.setHours(23, 59, 59, 999);
        data = await window.api.getSalesRange({ 
          start: start.toISOString(), 
          end: end.toISOString() 
        });
      } else if (filter === "custom" && range) {
        const start = new Date(range.start);
        const end = new Date(range.end);
        
        if (start > end) {
          alert("Start date cannot be after end date!");
          return;
        }
        
        // Set time to beginning of start day and end of end day
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        
        data = await window.api.getSalesRange({ 
          start: start.toISOString(), 
          end: end.toISOString() 
        });
      } else if (filter === "7days") {
        const start = new Date(now - 7 * 24 * 60 * 60 * 1000);
        start.setHours(0, 0, 0, 0);
        data = await window.api.getSalesRange({ 
          start: start.toISOString(), 
          end: now.toISOString() 
        });
      } else if (filter === "month") {
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        start.setHours(0, 0, 0, 0);
        data = await window.api.getSalesRange({ 
          start: start.toISOString(), 
          end: now.toISOString() 
        });
      } else if (filter === "year") {
        const start = new Date(now.getFullYear(), 0, 1);
        start.setHours(0, 0, 0, 0);
        data = await window.api.getSalesRange({ 
          start: start.toISOString(), 
          end: now.toISOString() 
        });
      }

      setSales(data);
      calculateSummary(data);
      prepareChartData(data);
    } catch (err) {
      console.error("Error loading sales:", err);
      alert("Error loading sales data. Please try again.");
    }
  };

  const calculateSummary = (data) => {
    const totalSales = data.reduce((sum, s) => sum + (s.total || 0), 0);
    const totalDiscountedSales = data.reduce((sum, s) => sum + (s.discounted_total || s.total || 0), 0);
    const totalDiscounts = data.reduce((sum, s) => sum + (s.discount_amount || 0), 0);
    const totalItems = data.reduce((sum, s) => sum + (s.total_items || 0), 0);
    const totalProfit = data.reduce((sum, s) => sum + (s.total_profit || 0), 0);
    const profitPercentage = totalDiscountedSales > 0 ? (totalProfit / totalDiscountedSales) * 100 : 0;
    
    setSummary({ 
      totalSales, 
      totalDiscountedSales,
      totalDiscounts,
      totalItems, 
      totalProfit,
      profitPercentage 
    });
  };

  const prepareChartData = (data) => {
    if (!data.length) {
      setChartData([]);
      return;
    }

    // Sort data by date
    const sortedData = [...data].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    const startDate = new Date(sortedData[0].date);
    const endDate = new Date(sortedData[sortedData.length - 1].date);
    const diffDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));

    let grouped = {};

    if (diffDays <= 1) {
      // Group by hour (AM/PM)
      sortedData.forEach((s) => {
        const date = new Date(s.date);
        const hour = date.getHours();
        const hour12 = hour % 12 || 12;
        const ampm = hour < 12 ? "AM" : "PM";
        const label = `${hour12} ${ampm}`;
        if (!grouped[label]) {
          grouped[label] = { sales: 0, discountedSales: 0, profit: 0 };
        }
        grouped[label].sales += (s.total || 0);
        grouped[label].discountedSales += (s.discounted_total || s.total || 0);
        grouped[label].profit += (s.total_profit || 0);
      });
      
      setChartData(
        Object.keys(grouped).map((h) => ({
          name: h,
          sales: Math.round(grouped[h].sales * 100) / 100,
          discountedSales: Math.round(grouped[h].discountedSales * 100) / 100,
          profit: Math.round(grouped[h].profit * 100) / 100,
          today: filter === "today",
        }))
      );
    } else if (diffDays <= 31) {
      // Group by day
      sortedData.forEach((s) => {
        const day = new Date(s.date).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric'
        });
        if (!grouped[day]) {
          grouped[day] = { sales: 0, discountedSales: 0, profit: 0 };
        }
        grouped[day].sales += (s.total || 0);
        grouped[day].discountedSales += (s.discounted_total || s.total || 0);
        grouped[day].profit += (s.total_profit || 0);
      });
      
      const todayStr = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      });
      
      setChartData(
        Object.keys(grouped).map((d) => ({
          name: d,
          sales: Math.round(grouped[d].sales * 100) / 100,
          discountedSales: Math.round(grouped[d].discountedSales * 100) / 100,
          profit: Math.round(grouped[d].profit * 100) / 100,
          today: d === todayStr,
        }))
      );
    } else {
      // Group by month
      sortedData.forEach((s) => {
        const date = new Date(s.date);
        const month = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        if (!grouped[month]) {
          grouped[month] = { sales: 0, discountedSales: 0, profit: 0 };
        }
        grouped[month].sales += (s.total || 0);
        grouped[month].discountedSales += (s.discounted_total || s.total || 0);
        grouped[month].profit += (s.total_profit || 0);
      });
      
      const currentMonth = new Date().toLocaleDateString('en-US', { 
        month: 'short', 
        year: 'numeric' 
      });
      
      setChartData(
        Object.keys(grouped).map((m) => ({
          name: m,
          sales: Math.round(grouped[m].sales * 100) / 100,
          discountedSales: Math.round(grouped[m].discountedSales * 100) / 100,
          profit: Math.round(grouped[m].profit * 100) / 100,
          today: m === currentMonth,
        }))
      );
    }
  };

  const handleCustomSearch = () => {
    if (!customRange.start || !customRange.end) {
      alert("Please select both start and end dates.");
      return;
    }
    loadSales(customRange);
  };

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    if (newFilter === "custom") {
      // Reset custom range when switching to custom filter
      setCustomRange({ start: "", end: "" });
      setSales([]);
      setChartData([]);
      setSummary({ 
        totalSales: 0, 
        totalDiscountedSales: 0,
        totalDiscounts: 0,
        totalItems: 0, 
        totalProfit: 0, 
        profitPercentage: 0 
      });
    }
  };

  // Format time for table (AM/PM)
  const formatDateTime = (dateStr) => {
    try {
      const date = new Date(dateStr);
      let hours = date.getHours();
      const minutes = date.getMinutes().toString().padStart(2, "0");
      const ampm = hours >= 12 ? "PM" : "AM";
      hours = hours % 12 || 12;
      return `${date.toLocaleDateString()} ${hours}:${minutes} ${ampm}`;
    } catch (error) {
      return "Invalid Date";
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount || 0);
  };

  // View sale details
  const viewSaleDetails = async (saleId) => {
    try {
      const details = await window.api.getSaleDetails(saleId);
      setSelectedSale(details);
      setShowSaleDetails(true);
    } catch (err) {
      console.error("Error loading sale details:", err);
      alert("Error loading sale details.");
    }
  };
  // Delete sale record
const deleteSaleRecord = async (saleId) => {
  saleId = Number(saleId);   // 🔥 FORCE number

  console.log("Deleting sale:", saleId);

  if (!saleId || isNaN(saleId)) {
    showToast("Invalid sale ID", "error");
    return;
  }

  if (!window.confirm("Are you sure you want to delete this sale? This will restore product stock.")) {
    return;
  }

  try {
    const result = await window.api.deleteSale(saleId);

    if (result.success) {
      setShowSaleDetails(false);
      showToast("Sale deleted successfully!", "success");
      loadSales();
    } else {
      showToast("Failed to delete sale.", "error");
    }
  } catch (err) {
    console.error("Delete error:", err);
    showToast("Error deleting sale.", "error");
  }
};


  // Custom tooltip for chart
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-300 rounded shadow-lg">
          <p className="font-bold text-gray-800">{label}</p>
          {chartType === "sales" ? (
            <>
              <p className="text-blue-600">
                Original: <span className="font-bold">Rs. {formatCurrency(payload[0].value)}</span>
              </p>
              <p className="text-green-600">
                After Discount: <span className="font-bold">Rs. {formatCurrency(payload[1]?.value)}</span>
              </p>
            </>
          ) : (
            <p className="text-green-600">
              Profit: <span className="font-bold">Rs. {formatCurrency(payload[0].value)}</span>
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Sales Dashboard</h2>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        {[
          ["all", "All"],
          ["today", "Today"],
          ["7days", "Last 7 Days"],
          ["month", "This Month"],
          ["year", "This Year"],
          ["custom", "Custom Range"],
        ].map(([val, label]) => (
          <button
            key={val}
            onClick={() => handleFilterChange(val)}
            className={`px-3 py-2 rounded text-sm font-medium ${
              filter === val
                ? "bg-blue-600 text-white"
                : "bg-gray-200 hover:bg-gray-300 text-gray-700"
            }`}
          >
            {label}
          </button>
        ))}

        {filter === "custom" && (
          <div className="flex flex-wrap items-center gap-2 ml-2">
            <div className="flex flex-col">
              <label className="text-sm text-gray-600 font-medium">Start Date</label>
              <input
                type="date"
                value={customRange.start}
                onChange={(e) => setCustomRange({ ...customRange, start: e.target.value })}
                className="p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-sm text-gray-600 font-medium">End Date</label>
              <input
                type="date"
                value={customRange.end}
                onChange={(e) => setCustomRange({ ...customRange, end: e.target.value })}
                className="p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              onClick={handleCustomSearch}
              className="px-4 py-2 rounded bg-green-600 text-white font-medium hover:bg-green-700 mt-6"
            >
              Search
            </button>
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-lg shadow mb-6 grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="text-center">
          <h3 className="text-gray-600 text-sm font-medium mb-2">Total Sales (Before Discount)</h3>
          <p className="text-2xl font-bold text-blue-600">Rs. {formatCurrency(summary.totalSales)}</p>
        </div>
        <div className="text-center">
          <h3 className="text-gray-600 text-sm font-medium mb-2">Total Discounts</h3>
          <p className="text-2xl font-bold text-red-600">-Rs. {formatCurrency(summary.totalDiscounts)}</p>
        </div>
        <div className="text-center">
          <h3 className="text-gray-600 text-sm font-medium mb-2">Net Sales (After Discount)</h3>
          <p className="text-2xl font-bold text-green-600">Rs. {formatCurrency(summary.totalDiscountedSales)}</p>
        </div>
        <div className="text-center">
          <h3 className="text-gray-600 text-sm font-medium mb-2">Total Profit</h3>
          <p className="text-2xl font-bold text-green-600">Rs. {formatCurrency(summary.totalProfit)}</p>
        </div>
        <div className="text-center">
          <h3 className="text-gray-600 text-sm font-medium mb-2">Profit Margin</h3>
          <p className="text-2xl font-bold text-purple-600">{summary.profitPercentage.toFixed(1)}%</p>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-gray-800">Sales & Profit Overview</h3>
          <div className="flex gap-2">
            <button
              onClick={() => setChartType("sales")}
              className={`px-3 py-1 rounded text-sm font-medium ${
                chartType === "sales"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-200 hover:bg-gray-300 text-gray-700"
              }`}
            >
              Sales
            </button>
            <button
              onClick={() => setChartType("profit")}
              className={`px-3 py-1 rounded text-sm font-medium ${
                chartType === "profit"
                  ? "bg-green-600 text-white"
                  : "bg-gray-200 hover:bg-gray-300 text-gray-700"
              }`}
            >
              Profit
            </button>
          </div>
        </div>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart 
              data={chartData} 
              margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis 
                dataKey="name" 
                tick={{ fill: '#555' }}
                axisLine={{ stroke: '#ddd' }}
              />
              <YAxis 
                tick={{ fill: '#555' }}
                axisLine={{ stroke: '#ddd' }}
                tickFormatter={(value) => `Rs. ${value}`}
              />
              <Tooltip content={<CustomTooltip />} />
              {chartType === "sales" ? (
                <>
                  <Bar 
                    dataKey="sales" 
                    name="Original Sales"
                    radius={[4, 4, 0, 0]}
                    fill="#4f46e5"
                  />
                  <Bar 
                    dataKey="discountedSales" 
                    name="After Discount"
                    radius={[4, 4, 0, 0]}
                    fill="#10b981"
                  />
                </>
              ) : (
                <Bar 
                  dataKey="profit" 
                  radius={[4, 4, 0, 0]}
                  fill="#059669"
                >
                  {chartData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`}
                      fill={entry.today ? "#f59e0b" : "#059669"}
                    />
                  ))}
                </Bar>
              )}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center text-gray-500 py-10 border-2 border-dashed border-gray-200 rounded-lg">
            <p className="text-lg">No sales data available for the selected period.</p>
            <p className="text-sm mt-2">Try selecting a different date range.</p>
          </div>
        )}
      </div>

      {/* Sales Table */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-gray-800">Sales Records</h3>
          <span className="text-sm text-gray-500">
            Showing {sales.length} transaction{sales.length !== 1 ? 's' : ''}
          </span>
        </div>
        
        {sales.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-gray-50">
                <tr>
                  <th className="p-3 text-left text-sm font-semibold text-gray-700 border-b">Date & Time</th>
                  <th className="p-3 text-right text-sm font-semibold text-gray-700 border-b">Original Total</th>
                  <th className="p-3 text-right text-sm font-semibold text-gray-700 border-b">Discount</th>
                  <th className="p-3 text-right text-sm font-semibold text-gray-700 border-b">Final Total</th>
                  <th className="p-3 text-right text-sm font-semibold text-gray-700 border-b">Profit</th>
                  <th className="p-3 text-right text-sm font-semibold text-gray-700 border-b">Margin %</th>
                  <th className="p-3 text-right text-sm font-semibold text-gray-700 border-b">Received</th>
                  <th className="p-3 text-right text-sm font-semibold text-gray-700 border-b">Change</th>
                  <th className="p-3 text-right text-sm font-semibold text-gray-700 border-b">Items</th>
                  <th className="p-3 text-center text-sm font-semibold text-gray-700 border-b">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => {
                  const finalTotal = s.discounted_total || s.total || 0;
                  const discountAmount = s.discount_amount || 0;
                  const discountPercent = s.discount || 0;
                  const profitMargin = finalTotal > 0 ? ((s.total_profit || 0) / finalTotal) * 100 : 0;
                  
                  return (
                    <tr key={s.id} className="hover:bg-gray-50 border-b">
                      <td className="p-3 text-sm text-gray-600">{formatDateTime(s.date)}</td>
                      <td className="p-3 text-sm text-right font-medium text-gray-900">
                        {formatCurrency(s.total)}
                      </td>
                      <td className="p-3 text-sm text-right">
                        {discountPercent > 0 ? (
                          <div>
                            <div className="text-red-600 font-medium">-{formatCurrency(discountAmount)}</div>
                            <div className="text-xs text-gray-500">({discountPercent}%)</div>
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="p-3 text-sm text-right font-medium text-green-600">
                        {formatCurrency(finalTotal)}
                      </td>
                      <td className={`p-3 text-sm text-right font-medium ${
                        (s.total_profit || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {formatCurrency(s.total_profit || 0)}
                      </td>
                      <td className="p-3 text-sm text-right text-gray-600">
                        {profitMargin.toFixed(1)}%
                      </td>
                      <td className="p-3 text-sm text-right text-gray-600">
                        {formatCurrency(s.received)}
                      </td>
                      <td className="p-3 text-sm text-right text-gray-600">
                        {formatCurrency(s.change)}
                      </td>
                      <td className="p-3 text-sm text-right text-gray-600">
                        {s.total_items || 0}
                      </td>
                      <td className="p-3 text-sm text-center">
                        <div className="flex gap-2 justify-center">
                        <button
                          onClick={() => viewSaleDetails(s.id)}
                          className="bg-blue-500 text-white px-3 py-1 rounded text-xs hover:bg-blue-600"
                        >
                          View
                        </button>

                        <button
                          onClick={() => deleteSaleRecord(Number(s.id))}
                          className="bg-red-500 text-white px-3 py-1 rounded text-xs hover:bg-red-600"
                        >
                          Delete
                        </button>
                      </div>

                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <p>No sales records found for the selected period.</p>
          </div>
        )}
      </div>

      {/* Sale Details Modal */}
      {showSaleDetails && selectedSale && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-gray-800">Sale Details</h3>
                <div className="flex gap-3">
                <button
                  onClick={() => deleteSaleRecord(Number(selectedSale.sale.id))}
                  className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
                >
                  Delete Sale
                </button>

                <button
                  onClick={() => setShowSaleDetails(false)}
                  className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
                >
                  Close
                </button>
              </div>

              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <p><strong>Date:</strong> {formatDateTime(selectedSale.sale.date)}</p>
                  <p><strong>Customer:</strong> {selectedSale.sale.customer_name || 'Walk-in Customer'}</p>
                </div>
                <div>
                  <p><strong>Original Total:</strong> Rs. {formatCurrency(selectedSale.sale.total)}</p>
                  {selectedSale.sale.discount > 0 && (
                    <>
                      <p><strong>Discount:</strong> {selectedSale.sale.discount}% (-Rs. {formatCurrency(selectedSale.sale.discount_amount)})</p>
                      <p><strong>Final Total:</strong> Rs. {formatCurrency(selectedSale.sale.discounted_total)}</p>
                    </>
                  )}
                  {selectedSale.sale.note && (
                    <p><strong>Note:</strong> {selectedSale.sale.note}</p>
                  )}
                </div>
              </div>

              <h4 className="font-semibold mb-3">Items Sold</h4>
              <table className="w-full border-collapse">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="p-2 text-left text-sm font-semibold border">Product</th>
                    <th className="p-2 text-right text-sm font-semibold border">Quantity</th>
                    <th className="p-2 text-right text-sm font-semibold border">Price</th>
                    <th className="p-2 text-right text-sm font-semibold border">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedSale.items.map((item, index) => (
                    <tr key={index} className="border">
                      <td className="p-2 text-sm border">{item.product_name}</td>
                      <td className="p-2 text-sm text-right border">{item.quantity}</td>
                      <td className="p-2 text-sm text-right border">Rs. {formatCurrency(item.price)}</td>
                      <td className="p-2 text-sm text-right border">Rs. {formatCurrency(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {toast.show && (
        <div
        className={`fixed bottom-6 right-6 px-4 py-3 rounded shadow-lg text-white z-50
        ${toast.type === "success" ? "bg-green-600" : "bg-red-600"}`}
        >
        {toast.message}
    </div>
  )}
      
    </div>
    
  );
}

export default Sales;