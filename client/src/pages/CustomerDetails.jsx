import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/api";
import { useShop } from "../auth/ShopContext";
import { getCustomerById } from "../api/customerApi";

export default function CustomerDetails() {
  const { customerId } = useParams();
  const { shopId } = useShop();

  const [customer, setCustomer] = useState(null);
  const [dues, setDues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!shopId || !customerId) return;

    let cancelled = false;

    async function loadDetails() {
      setLoading(true);
      setError("");

      try {
        const [customerData, duesResponse] = await Promise.all([
          getCustomerById(shopId, customerId),
          api.get(
            `/shops/${shopId}/payments/customers/${customerId}/dues`
          ),
        ]);

        if (cancelled) return;

        setCustomer(customerData);

        const duesData =
          duesResponse.data.dues ??
          duesResponse.data.sales ??
          duesResponse.data;

        setDues(Array.isArray(duesData) ? duesData : []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load customer details."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDetails();

    return () => {
      cancelled = true;
    };
  }, [shopId, customerId]);

  if (!shopId) return <p>Please select a shop first.</p>;

  if (loading) {
    return <p className="p-4">Loading customer details...</p>;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <p className="text-red-600">{error}</p>
        <Link to="/customers" className="text-blue-600">
          Back to customers
        </Link>
      </div>
    );
  }

  if (!customer) {
    return <p>Customer not found.</p>;
  }

  return (
    <div className="space-y-6">
      <Link
        to="/customers"
        className="text-sm font-medium text-blue-600 hover:underline"
      >
        ← Back to customers
      </Link>

      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold">{customer.name}</h1>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm text-slate-500">Customer code</p>
            <p className="font-medium">{customer.customerCode || "—"}</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Phone</p>
            <p className="font-medium">{customer.phone || "—"}</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Address</p>
            <p className="font-medium">{customer.address || "—"}</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Status</p>
            <p className="font-medium">
              {customer.isActive ? "Active" : "Inactive"}
            </p>
          </div>
        </div>

        {customer.notes && (
          <div className="mt-4">
            <p className="text-sm text-slate-500">Notes</p>
            <p>{customer.notes}</p>
          </div>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Outstanding dues</h2>

        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-4">Sale number</th>
                <th className="p-4">Total</th>
                <th className="p-4">Paid</th>
                <th className="p-4">Balance due</th>
                <th className="p-4">Due date</th>
              </tr>
            </thead>

            <tbody>
              {dues.length ? (
                dues.map((sale, index) => {
                  const total = Number(sale.total ?? 0);
                  const paid = Number(
                    sale.paidAmount ?? sale.amountPaid ?? 0
                  );
                  const balance = Number(
                    sale.balanceDue ??
                      sale.outstanding ??
                      Math.max(0, total - paid)
                  );

                  return (
                    <tr key={sale._id || index} className="border-t">
                      <td className="p-4">
                        {sale.saleNumber || sale._id || "—"}
                      </td>
                      <td className="p-4">₹{total.toFixed(2)}</td>
                      <td className="p-4">₹{paid.toFixed(2)}</td>
                      <td className="p-4 font-medium">
                        ₹{balance.toFixed(2)}
                      </td>
                      <td className="p-4">
                        {sale.dueDate
                          ? new Date(sale.dueDate).toLocaleDateString(
                              "en-IN"
                            )
                          : "Not set"}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="p-5 text-slate-500">
                    No outstanding dues found for this customer.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
