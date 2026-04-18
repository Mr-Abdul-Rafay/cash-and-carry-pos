import { useState, useEffect, useRef } from "react";
import toast, { Toaster } from "react-hot-toast";
import "../receipt.css";

function Cashier() {
  const [input, setInput] = useState("");
  const [customer, setCustomer] = useState("");
  const [cart, setCart] = useState([]);
  const [total, setTotal] = useState(0);
  const [discountedTotal, setDiscountedTotal] = useState(0);
  const [discount, setDiscount] = useState("");
  const [note, setNote] = useState("");
  const [received, setReceived] = useState("");
  const [change, setChange] = useState(0);
  const [suggestions, setSuggestions] = useState([]);
  const [allProducts, setAllProducts] = useState([]);

  const barcodeBuffer = useRef("");
  const barcodeTimer = useRef(null);

  // Load products
  useEffect(() => {
    const loadProducts = async () => {
      try {
        const products = await window.api.getProducts();
        setAllProducts(products || []);
      } catch {
        toast.error("Failed to load products");
      }
    };
    loadProducts();
  }, []);

  // Search suggestions
  useEffect(() => {
    if (!input.trim()) return setSuggestions([]);

    const search = input.toLowerCase();
    const filtered = allProducts.filter((p) =>
      String(p.name).toLowerCase().startsWith(search) ||
      String(p.barcode || "").startsWith(search)
    );

    setSuggestions(filtered.slice(0, 8));
  }, [input, allProducts]);

  // Add item
  const addItem = async (product = null) => {
    if (!product) {
      const query = input.trim();
      if (!query) {
        toast.error("Enter name or barcode");
        return;
      }

      product =
        allProducts.find(
          (p) =>
            String(p.barcode) === query ||
            String(p.name).toLowerCase() === query.toLowerCase()
        ) || (await window.api.getProduct(query));
    }

    if (!product) return toast.error("Product not found");

    setCart((prev) => {
      const exists = prev.find((i) => i.id === product.id);
      if (exists)
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      return [...prev, { ...product, quantity: 1 }];
    });

    toast.success(`${product.name} added`);
    setInput("");
    setSuggestions([]);
  };

  // Barcode listener
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Enter") {
        const code = barcodeBuffer.current.trim();
        barcodeBuffer.current = "";
        clearTimeout(barcodeTimer.current);

        if (code) {
          const product = allProducts.find((p) => String(p.barcode) === code);
          if (product) addItem(product);
          else
            window.api.getProduct(code).then((res) =>
              res ? addItem(res) : toast.error("Invalid barcode")
            );
        }
      } else {
        barcodeBuffer.current += e.key;
        clearTimeout(barcodeTimer.current);
        barcodeTimer.current = setTimeout(() => {
          barcodeBuffer.current = "";
        }, 300);
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [allProducts]);

  // Totals
  useEffect(() => {
    const sub = cart.reduce(
      (sum, i) => sum + i.selling_price * i.quantity,
      0
    );
    const d = Number(discount) || 0;
    const dAmt = sub * (d / 100);
    setTotal(sub);
    setDiscountedTotal(sub - dAmt);
  }, [cart, discount]);

  const handleCheckout = async () => {
    if (!cart.length) return toast.error("Cart empty");

    const d = Number(discount) || 0;
    const dAmt = total * (d / 100);
    const finalTotal = total - dAmt;

    if (Number(received) < finalTotal)
      return toast.error("Received is less than total");

    const chg = Number(received) - finalTotal;
    setChange(chg);

    try {
      await window.api.saveSale({
        cart,
        total,
        discount: d,
        discountAmount: dAmt,
        discountedTotal: finalTotal,
        received: Number(received),
        change: chg,
        customer: customer || "Walk-in Customer",
        note,
      });

      toast.success("Printing receipt...");

      setTimeout(async () => {
        const result = await window.api.printReceipt({
          date: new Date().toLocaleString(),
          cart: cart.map((i) => ({
            name: i.name,
            qty: i.quantity,
            price: i.selling_price,
            total: (i.selling_price * i.quantity).toFixed(2),
          })),
          total: total.toFixed(2),
          discount: d,
          discountAmount: dAmt.toFixed(2),
          discountedTotal: finalTotal.toFixed(2),
          received: Number(received).toFixed(2),
          change: chg.toFixed(2),
          note,
          customer: customer || "Walk-in Customer",
        });

        if (!result.success) return toast.error("Print failed");

        // Reset sale
        setCart([]);
        setDiscount("");
        setCustomer("");
        setNote("");
        setReceived("");
        setChange(0);
      }, 500);
    } catch (err) {
      toast.error("Error processing sale");
    }
  };

  const handleNewSale = () => {
    setInput("");
    setCustomer("");
    setCart([]);
    setDiscount("");
    setNote("");
    setReceived("");
    setChange(0);
    setSuggestions([]);
    toast("New sale started");
  };

  return (
    <div className="p-6 relative">
      <Toaster position="top-right" />

      <div className="flex justify-between mb-4">
        <h2 className="text-2xl font-bold">Cashier</h2>
        <button onClick={handleNewSale} className="bg-gray-600 text-white px-4 py-2 rounded">
          New Sale
        </button>
      </div>

      <input
        className="border p-2 w-full mb-4 rounded"
        placeholder="Customer name (optional)"
        value={customer}
        onChange={(e) => setCustomer(e.target.value)}
      />

      <div className="flex space-x-2 mb-4">
        <input
          className="border p-2 w-full rounded"
          placeholder="Scan barcode or enter name"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addItem()}
          autoFocus
        />

        <button className="bg-blue-600 px-4 py-2 text-white rounded" onClick={() => addItem()}>
          Add
        </button>
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <ul className="bg-white border rounded shadow absolute z-10 w-full max-h-48 overflow-auto">
          {suggestions.map((p) => (
            <li
              key={p.id}
              className="p-2 hover:bg-gray-100 cursor-pointer border-b"
              onClick={() => addItem(p)}
            >
              {p.name} — Rs. {p.selling_price}
            </li>
          ))}
        </ul>
      )}

      {/* Cart Table */}
      <table className="w-full bg-white rounded shadow text-sm mt-4">
        <thead className="bg-gray-100">
          <tr>
            <th className="p-2">Product</th>
            <th className="p-2">Price</th>
            <th className="p-2">Qty</th>
            <th className="p-2">Total</th>
            <th className="p-2">Action</th>
          </tr>
        </thead>

        <tbody>
          {cart.length === 0 ? (
            <tr>
              <td colSpan="5" className="text-center p-4 text-gray-500">
                No items
              </td>
            </tr>
          ) : (
            cart.map((i) => (
              <tr key={i.id} className="border-b">
                <td className="p-2">{i.name}</td>
                <td className="p-2">{i.selling_price}</td>
                <td className="p-2">
                  <input
                    type="number"
                    min="1"
                    value={i.quantity}
                    className="border w-12 text-center rounded"
                    onChange={(e) =>
                      setCart((prev) =>
                        prev.map((x) =>
                          x.id === i.id ? { ...x, quantity: Number(e.target.value) } : x
                        )
                      )
                    }
                  />
                </td>
                <td className="p-2">{(i.selling_price * i.quantity).toFixed(2)}</td>
                <td className="p-2">
                  <button
                    onClick={() => setCart((prev) => prev.filter((x) => x.id !== i.id))}
                    className="bg-red-500 text-white px-3 py-1 rounded"
                  >
                    ❌
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="mt-4 grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label>Discount (%):</label>
          <input
            type="number"
            className="border p-2 rounded w-24"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
          />

          <label>Note:</label>
          <input
            type="text"
            className="border p-2 w-full rounded"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="space-y-2 text-right">
          <div>Subtotal: Rs. {total.toFixed(2)}</div>
          {discount > 0 && (
            <>
              <div className="text-red-600">
                Discount: -Rs. {(total * (discount / 100)).toFixed(2)}
              </div>
              <div className="text-green-600 font-bold">
                Total: Rs. {discountedTotal.toFixed(2)}
              </div>
            </>
          )}

          <label>Received:</label>
          <input
            type="number"
            className="border p-2 rounded w-24"
            value={received}
            onChange={(e) => setReceived(e.target.value)}
          />

          <div>Change: Rs. {change.toFixed(2)}</div>

          <button
            className="bg-green-600 text-white px-6 py-2 rounded"
            onClick={handleCheckout}
            disabled={!cart.length}
          >
            🖨️ Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}

export default Cashier;
