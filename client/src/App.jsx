
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AuthProvider } from "./auth/AuthContext";
import { ShopProvider } from "./auth/ShopContext";

import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";

import Login from "./pages/Login";
import Register from "./pages/Register";
import CreateShop from "./pages/CreateShop";
import NotFound from "./pages/NotFound";

import Categories from "./pages/Categories";
import Products from "./pages/Products";
import Customers from "./pages/Customers";
import CustomerDetails from "./pages/CustomerDetails";
import Sales from "./pages/Sales";
import Payments from "./pages/Payments";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Staff from "./pages/Staff";
import Subscription from "./pages/Subscription";
import WhatsAppHistory from "./pages/WhatsAppHistory";
import Suppliers from "./pages/Suppliers";
import Purchases from "./pages/Purchases";
import ReturnsRefunds from "./pages/ReturnsRefunds";
import Invoices from "./pages/Invoices";
import CustomerLedger from "./pages/CustomerLedger";
import CustomerStatements from "./pages/CustomerStatements";
import DashboardOverview from "./pages/DashboardOverview";
import ReminderSettings from "./pages/ReminderSettings";
import StockAdjustment from "./pages/StockAdjustment";

import PlatformAdmin from "./pages/PlatformAdmin";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ShopProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Protected routes */}
            <Route element={<ProtectedRoute />}>
              {/* Shop setup has no dashboard sidebar */}
              <Route
                path="/create-shop"
                element={<CreateShop />}
              />

              {/* Dashboard layout and its pages */}
              <Route element={<DashboardLayout />}>
                <Route
                  path="/"
                  element={<Navigate to="/dashboard" replace />}
                />

                <Route path="/dashboard" element={<DashboardOverview />} />
                <Route path="/products" element={<Products />} />
                <Route path="/categories" element={<Categories />} />
                <Route path="/customers" element={<Customers />} />
                <Route path="/customers/:customerId" element={<CustomerDetails />} />
                <Route path="/payments" element={<Payments />} />
                <Route path="/sales" element={<Sales />} />
                <Route
                  path="/sales/:saleId/invoice"
                  element={<Invoices />}
                />
                <Route path="/reports" element={<Reports />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/staff" element={<Staff />} />
                <Route path="/subscription" element={<Subscription />} />
                <Route path="/returns-refunds" element={<ReturnsRefunds />} />
                <Route path="/invoices" element={<Invoices />} />
                <Route path="/customer-ledger" element={<CustomerLedger />} />
                <Route path="/customer-statements" element={<CustomerStatements />} />
                <Route path="/reminder-settings" element={<ReminderSettings />} />
                <Route path="/stock-adjustment" element={<StockAdjustment />} />
                <Route path="/whatsapp" element={<WhatsAppHistory />} />
                <Route path="/suppliers" element={<Suppliers />} />
                <Route path="/purchases" element={<Purchases />} />
                <Route
                  path="/platform-admin"
                  element={<PlatformAdmin />}
                />
              </Route>
            </Route>

            {/* Unknown routes */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </ShopProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
