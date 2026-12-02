
import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import ShopSelector from "../components/ShopSelector";

const navigationGroups = [
  {
    title: "Workspace",
    links: [
      { label: "Overview", to: "/dashboard", icon: "◫", end: true },
    ],
  },
  {
    title: "Inventory",
    links: [
      { label: "Products", to: "/products", icon: "▦" },
      { label: "Categories", to: "/categories", icon: "▤" },
      { label: "Stock adjustment", to: "/stock-adjustment", icon: "↕" },
      { label: "Suppliers", to: "/suppliers", icon: "♧" },
      { label: "Purchases", to: "/purchases", icon: "↓" },
    ],
  },
  {
    title: "Sales & customers",
    links: [
      { label: "Customers", to: "/customers", icon: "♙" },
      { label: "Sales & billing", to: "/sales", icon: "▧" },
      { label: "Invoices", to: "/invoices", icon: "▨" },
      { label: "Payments & dues", to: "/payments", icon: "₹" },
      { label: "Customer ledger", to: "/customer-ledger", icon: "≡" },
      { label: "Customer statements", to: "/customer-statements", icon: "▤" },
      { label: "Returns & refunds", to: "/returns-refunds", icon: "↶" },
    ],
  },
  {
    title: "Insights & automation",
    links: [
      { label: "Reports", to: "/reports", icon: "▥" },
      { label: "WhatsApp history", to: "/whatsapp", icon: "◉" },
      { label: "Payment reminders", to: "/reminder-settings", icon: "♧" },
    ],
  },
  {
    title: "Administration",
    links: [
      { label: "Staff & access", to: "/staff", icon: "♙" },
      { label: "Subscription & plans", to: "/subscription", icon: "◇" },
      { label: "Settings", to: "/settings", icon: "⚙" },
    ],
  },
];

const pageTitles = Object.fromEntries(
  navigationGroups.flatMap((group) =>
    group.links.map((link) => [link.to, link.label])
  )
);

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const currentTitle =
    pageTitles[location.pathname] ||
    (location.pathname.startsWith("/customers/")
      ? "Customer details"
      : "ShopFlow workspace");

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
      setLoggingOut(false);
    }
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm lg:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen((open) => !open)}
          aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileMenuOpen}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-xl text-slate-700 hover:bg-slate-50"
        >
          {mobileMenuOpen ? "×" : "☰"}
        </button>

        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white">
            S
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            Shop<span className="text-indigo-600">Flow</span>
          </span>
        </div>

        <div
          className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700"
          title={user?.name || user?.email || "Shop user"}
        >
          {(user?.name || user?.email || "U").charAt(0).toUpperCase()}
        </div>
      </header>

      <div className="lg:flex">
        {/* Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? "block" : "hidden"
          } fixed inset-x-0 bottom-0 top-16 z-30 overflow-y-auto border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:block lg:h-screen lg:w-72 lg:shrink-0`}
        >
          <div className="flex h-full flex-col">
            {/* Brand */}
            <div className="hidden h-20 items-center gap-3 border-b border-slate-100 px-6 lg:flex">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-extrabold text-white shadow-lg shadow-indigo-200">
                S
              </span>
              <div>
                <p className="text-xl font-extrabold tracking-tight text-slate-900">
                  Shop<span className="text-indigo-600">Flow</span>
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Retail management
                </p>
              </div>
            </div>

            {/* Workspace selector */}
            <div className="border-b border-slate-100 p-4">
              <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                Current workspace
              </p>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                <ShopSelector />
              </div>
            </div>

            {/* Navigation */}
            <nav
              aria-label="Main navigation"
              className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
            >
              {navigationGroups.map((group) => (
                <div key={group.title}>
                  <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {group.title}
                  </p>

                  <div className="space-y-1">
                    {group.links.map((link) => (
                      <NavLink
                        key={link.to}
                        to={link.to}
                        end={link.end}
                        onClick={closeMobileMenu}
                        className={({ isActive }) =>
                          [
                            "group flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
                            isActive
                              ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-100"
                              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                          ].join(" ")
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span
                              className={[
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base transition-colors",
                                isActive
                                  ? "bg-white text-indigo-600 shadow-sm"
                                  : "bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-indigo-600",
                              ].join(" ")}
                              aria-hidden="true"
                            >
                              {link.icon}
                            </span>

                            <span className="min-w-0 flex-1">
                              {link.label}
                            </span>

                            {isActive && (
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-indigo-600"
                                aria-hidden="true"
                              />
                            )}
                          </>
                        )}
                      </NavLink>
                    ))}
                  </div>
                </div>
              ))}
            </nav>

            {/* Account footer */}
            <div className="border-t border-slate-100 p-4">
              <div className="mb-3 flex min-w-0 items-center gap-3 rounded-xl bg-slate-50 p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
                  {(user?.name || user?.email || "U")
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {user?.name || "Shop user"}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {user?.email || "Signed in"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span aria-hidden="true">↪</span>
                {loggingOut ? "Signing out..." : "Sign out"}
              </button>

              <p className="mt-4 text-center text-[10px] text-slate-400">
                ShopFlow · Retail workspace
              </p>
            </div>
          </div>
        </aside>

        {/* Main workspace */}
        <main className="min-w-0 flex-1">
          {/* Desktop top bar */}
          <header className="sticky top-0 z-20 hidden h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-8 backdrop-blur lg:flex xl:px-10">
            <div>
              <p className="text-xs font-medium text-slate-400">
                ShopFlow / Workspace
              </p>
              <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
                {currentTitle}
              </h1>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden text-right xl:block">
                <p className="text-sm font-semibold text-slate-800">
                  {user?.name || "Welcome back"}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Manage your shop operations
                </p>
              </div>

              <div
                className="flex h-10 w-10 items-center justify-center rounded-full border border-indigo-100 bg-indigo-50 font-bold text-indigo-700"
                title={user?.email || "Shop user"}
              >
                {(user?.name || user?.email || "U")
                  .charAt(0)
                  .toUpperCase()}
              </div>
            </div>
          </header>

          {/* Page content */}
          <div className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8 xl:p-10">
            <div className="mb-6 lg:hidden">
              <p className="text-xs font-medium text-slate-400">
                ShopFlow / Workspace
              </p>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                {currentTitle}
              </h1>
            </div>

            <Outlet />
          </div>

          <footer className="border-t border-slate-200/80 px-6 py-5 text-center text-xs text-slate-400">
            ShopFlow · Retail operations, simplified
          </footer>
        </main>
      </div>
    </div>
  );
}