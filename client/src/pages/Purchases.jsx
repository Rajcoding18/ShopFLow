
import { useEffect, useState } from "react";
import { useShop } from "../auth/ShopContext";
import api from "../api/api";
import {
  getSuppliers,
} from "../api/supplierApi";
import {
  getPurchases,
  createPurchase,
} from "../api/purchaseApi";
import {
  getErrorMessage,
  unwrapList,
  formatDateTime,
  formatCurrency,
} from "../api/apiHelpers";

export default function Purchases() {
  const { shopId } = useShop();

  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [purchases, setPurchases] = useState([]);

  const [supplierId, setSupplierId] = useState("");
  const [items, setItems] = useState([
    { productId: "", quantity: "1", unitCost: "" },
  ]);
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadData() {
    if (!shopId) return;

    setLoading(true);
    setError("");

    try {
      const [supplierData, purchaseData, productResponse] =
        await Promise.all([
          getSuppliers(shopId),
          getPurchases(shopId),
          api.get(`/shops/${shopId}/products`),
        ]);

      setSuppliers(
        Array.isArray(supplierData)
          ? supplierData
          : unwrapList(supplierData, ["suppliers", "items", "data"])
      );

      setPurchases(
        Array.isArray(purchaseData)
          ? purchaseData
          : unwrapList(purchaseData, ["purchases", "items", "data"])
      );

      setProducts(
        unwrapList(productResponse, ["products", "items", "data"])
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load purchase data."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [shopId]);

  function updateItem(index, field, value) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addItem() {
    setItems((current) => [
      ...current,
      { productId: "", quantity: "1", unitCost: "" },
    ]);
  }

  function removeItem(index) {
    setItems((current) =>
      current.length === 1
        ? current
        : current.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!shopId) {
      setError("Please select a shop first.");
      return;
    }

    if (!supplierId) {
      setError("Please select a supplier.");
      return;
    }

    const validItems = items.map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity),
      unitCost: Number(item.unitCost),
    }));

    if (
      validItems.some(
        (item) =>
          !item.productId ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.unitCost) ||
          item.unitCost < 0
      )
    ) {
      setError("Select a product and enter a valid quantity and unit cost for every item.");
      return;
    }

    const payload = {
      supplierId,
      items: validItems,
      notes: notes.trim(),
    };

    setSaving(true);

    try {
      await createPurchase(shopId, payload);

      setSuccess("Purchase recorded successfully.");
      setSupplierId("");
      setItems([{ productId: "", quantity: "1", unitCost: "" }]);
      setNotes("");

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to record purchase."));
    } finally {
      setSaving(false);
    }
  }

  function purchaseTotal(purchase) {
    if (Number.isFinite(Number(purchase.total))) {
      return Number(purchase.total);
    }

    return (purchase.items || []).reduce(
      (sum, item) =>
        sum + Number(item.quantity || 0) * Number(item.unitCost ?? item.costPrice ?? 0),
      0
    );
  }

  if (!shopId) {
    return <main className="page-container"><h1>Purchases</h1><p>Please select a shop first.</p></main>;
  }

  return (
    <main className="page-container">
      <h1>Purchases</h1>
      <p>Record supplier purchases and incoming stock.</p>

      {error && <p role="alert" className="error-message">{error}</p>}
      {success && <p role="status" className="success-message">{success}</p>}

      <section className="card">
        <h2>Record a purchase</h2>

        <form onSubmit={handleSubmit}>
          <label htmlFor="purchase-supplier">Supplier</label>
          <select
            id="purchase-supplier"
            value={supplierId}
            onChange={(event) => setSupplierId(event.target.value)}
            required
          >
            <option value="">Select supplier</option>
            {suppliers.map((supplier) => (
              <option key={supplier._id || supplier.id} value={supplier._id || supplier.id}>
                {supplier.name || supplier.businessName || "Unnamed supplier"}
              </option>
            ))}
          </select>

          <h3>Purchase items</h3>

          {items.map((item, index) => (
            <div className="purchase-item" key={index}>
              <label>
                Product
                <select
                  value={item.productId}
                  onChange={(event) =>
                    updateItem(index, "productId", event.target.value)
                  }
                  required
                >
                  <option value="">Select product</option>
                  {products.map((product) => (
                    <option
                      key={product._id || product.id}
                      value={product._id || product.id}
                    >
                      {product.name} {product.sku ? `(${product.sku})` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Quantity
                <input
                  type="number"
                  min="0.001"
                  step="any"
                  value={item.quantity}
                  onChange={(event) =>
                    updateItem(index, "quantity", event.target.value)
                  }
                  required
                />
              </label>

              <label>
                Unit cost (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={item.unitCost}
                  onChange={(event) =>
                    updateItem(index, "unitCost", event.target.value)
                  }
                  required
                />
              </label>

              <p>
                Line total:{" "}
                {formatCurrency(
                  Number(item.quantity || 0) * Number(item.unitCost || 0)
                )}
              </p>

              {items.length > 1 && (
                <button type="button" onClick={() => removeItem(index)}>
                  Remove item
                </button>
              )}
            </div>
          ))}

          <button type="button" onClick={addItem}>
            + Add another product
          </button>

          <label htmlFor="purchase-notes">Notes</label>
          <textarea
            id="purchase-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
          />

          <h3>
            Total:{" "}
            {formatCurrency(
              items.reduce(
                (sum, item) =>
                  sum +
                  Number(item.quantity || 0) * Number(item.unitCost || 0),
                0
              )
            )}
          </h3>

          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Record purchase"}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Purchase history</h2>

        {loading ? (
          <p>Loading purchases...</p>
        ) : purchases.length === 0 ? (
          <p>No purchases recorded yet.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th>Items</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((purchase) => (
                  <tr key={purchase._id || purchase.id}>
                    <td>
                      {formatDateTime(
                        purchase.createdAt || purchase.purchaseDate
                      )}
                    </td>
                    <td>
                      {purchase.supplier?.name ||
                        purchase.supplierName ||
                        suppliers.find(
                          (supplier) =>
                            (supplier._id || supplier.id) ===
                            (purchase.supplierId?._id ||
                              purchase.supplierId ||
                              purchase.supplier?._id)
                        )?.name ||
                        "—"}
                    </td>
                    <td>{purchase.items?.length || 0}</td>
                    <td>{formatCurrency(purchaseTotal(purchase))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
