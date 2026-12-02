import { useShop } from "../auth/ShopContext";

export default function ShopSelector() {
  const {
    shops,
    shopId,
    setShopId,
    loading,
    error,
  } = useShop();

  if (loading) {
    return (
      <div className="text-sm text-gray-500">
        Loading shops...
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-sm text-red-600">
        {error}
      </div>
    );
  }

  if (!shops || shops.length === 0) {
    return (
      <div className="text-sm text-gray-500">
        No shops available.
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="shop-selector"
        className="text-sm font-medium text-gray-700"
      >
        Shop:
      </label>

      <select
        id="shop-selector"
        value={shopId || ""}
        onChange={(event) => setShopId(event.target.value)}
        className="max-w-56 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
      >
        {shops.map((shop) => (
          <option
            key={shop._id || shop.id}
            value={shop._id || shop.id}
          >
            {shop.name || shop.businessName || "Unnamed shop"}
          </option>
        ))}
      </select>
    </div>
  );
}