const cards = [
  { title: "Total Sales", value: "—", note: "Sales overview" },
  { title: "Products", value: "—", note: "Inventory overview" },
  { title: "Customers", value: "—", note: "Customer overview" },
  { title: "Pending Dues", value: "—", note: "Payment overview" },
];

export default function Dashboard() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-slate-500">
          Here is your shop's overview.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.title} className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{card.title}</p>
            <p className="my-3 text-3xl font-bold text-slate-900">
              {card.value}
            </p>
            <p className="text-sm text-slate-500">{card.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Welcome to ShopFlow</h2>
        <p className="mt-2 text-sm text-slate-600">
          Manage products, customers, billing, inventory, and customer dues
          from one place.
        </p>
      </div>
    </div>
  );
}