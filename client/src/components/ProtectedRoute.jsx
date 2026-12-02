
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useShop } from "../auth/ShopContext";

export default function ProtectedRoute() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const location = useLocation();

  const isPlatformAdminRoute =
    location.pathname.startsWith("/platform-admin");

  const {
    shops = [],
    loading: shopLoading,
    error,
    refreshShops,
  } = useShop();

  // Wait until the login session has been checked.
  if (authLoading) {
    return <p className="p-6">Loading ShopFlow...</p>;
  }

  // Require a valid login session.
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  // Platform Admin does not require a shop.
  // Its API must still verify platform-admin permission.
  if (isPlatformAdminRoute) {
    return <Outlet />;
  }

  // Wait for shop data before checking shop access.
  if (shopLoading) {
    return <p className="p-6">Loading your shops...</p>;
  }

  if (error) {
    return (
      <div className="p-6">
        <h2 className="text-lg font-semibold text-red-600">
          Could not load your shops
        </h2>

        <p className="mt-2 text-sm text-gray-600">{error}</p>

        <button
          type="button"
          onClick={refreshShops}
          className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  if (shops.length === 0 && location.pathname !== "/create-shop") {
    return <Navigate to="/create-shop" replace />;
  }

  if (shops.length > 0 && location.pathname === "/create-shop") {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
