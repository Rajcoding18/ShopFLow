
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import api from "../api/api";
import { useAuth } from "./AuthContext";
import { unwrapList, getErrorMessage } from "../api/apiHelpers";

const ShopContext = createContext(null);
const STORAGE_KEY = "shopflow_shop_id";

function normalizeShop(item) {
  // Support common membership response formats.
  const shop =
    item?.shop && typeof item.shop === "object"
      ? item.shop
      : item?.shopId && typeof item.shopId === "object"
        ? item.shopId
        : item;

  const id = shop?._id || shop?.id || item?.shopId;

  if (!id || typeof id !== "string" && typeof id !== "number") {
    return null;
  }

  return {
    ...shop,
    _id: String(id),
    role: item?.role || shop?.role || null,
  };
}

export function ShopProvider({ children }) {
  const { user, loading: authLoading } = useAuth();

  const [shops, setShops] = useState([]);
  const [shopId, setShopIdState] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshShops = useCallback(async () => {
    if (!user) {
      setShops([]);
      setShopIdState("");
      setError("");
      setLoading(false);

      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Storage may be unavailable in some browser environments.
      }

      return [];
    }

    setLoading(true);
    setError("");

    try {
      const response = await api.get("/shops");
      const items = unwrapList(response, ["shops", "memberships"]);
      const availableShops = items
        .map(normalizeShop)
        .filter(Boolean);

      console.log("Shop API response:", response.data);
      console.log("Extracted shops:", availableShops);

      // Remove duplicate IDs from the displayed shop list.
      const uniqueShops = [
        ...new Map(
          availableShops.map((shop) => [shop._id, shop])
        ).values(),
      ];

      setShops(uniqueShops);

      let savedShopId = "";

      try {
        savedShopId = sessionStorage.getItem(STORAGE_KEY) || "";
      } catch {
        savedShopId = "";
      }

      const savedShopExists = uniqueShops.some(
        (shop) => shop._id === savedShopId
      );

      const nextShopId = savedShopExists
        ? savedShopId
        : uniqueShops[0]?._id || "";

      setShopIdState(nextShopId);

      try {
        if (nextShopId) {
          sessionStorage.setItem(STORAGE_KEY, nextShopId);
        } else {
          sessionStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        // The selected shop still works in memory without storage.
      }

      return uniqueShops;
    } catch (err) {
      setShops([]);
      setShopIdState("");
      setError(
        getErrorMessage(err, "Could not load your shops.")
      );
      return [];
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;

    refreshShops();
  }, [authLoading, refreshShops]);

  const setShopId = useCallback(
    (nextId) => {
      const normalizedId = String(nextId || "");

      // Only allow selecting a shop present in the loaded list.
      const isAvailable = shops.some(
        (shop) => shop._id === normalizedId
      );

      if (!isAvailable) return;

      setShopIdState(normalizedId);

      try {
        sessionStorage.setItem(STORAGE_KEY, normalizedId);
      } catch {
        // Keep the selection in React state if storage is unavailable.
      }
    },
    [shops]
  );

  const activeShop = useMemo(
    () => shops.find((shop) => shop._id === shopId) || null,
    [shops, shopId]
  );

  const value = useMemo(
    () => ({
      shops,
      shopId,
      setShopId,
      activeShop,
      loading: authLoading || loading,
      error,
      refreshShops,
    }),
    [
      shops,
      shopId,
      setShopId,
      activeShop,
      authLoading,
      loading,
      error,
      refreshShops,
    ]
  );

  return (
    <ShopContext.Provider value={value}>
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const context = useContext(ShopContext);

  if (!context) {
    throw new Error("useShop must be used inside ShopProvider.");
  }

  return context;
}
