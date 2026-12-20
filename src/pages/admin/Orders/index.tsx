import { useState } from "react";

import { ViewSwitch } from "@/pages/admin/components/routing/ViewSwitch";
import { OrdersPanel } from "./components/OrdersPanel";
import RoutingPanel from "./components/routing/RoutingPanel";

type View = "orders" | "routing";

const VIEWS: { key: View; label: string }[] = [
  { key: "orders", label: "All orders" },
  { key: "routing", label: "Franchise routing" },
];

const Orders = () => {
  const [view, setView] = useState<View>(() =>
    sessionStorage.getItem("ordersView") === "routing" ? "routing" : "orders",
  );

  return (
    <div>
      <div className="mb-4">
        <h2 className="mb-2 font-inter text-[20px] font-semibold text-brand">
          Orders
        </h2>
        <p className="text-sm text-neutral600">This contains all placed orders</p>
      </div>

      <ViewSwitch
        label="Orders view"
        options={VIEWS}
        value={view}
        onChange={(next) => {
          sessionStorage.setItem("ordersView", next);
          setView(next);
        }}
      />

      {view === "routing" ? <RoutingPanel /> : <OrdersPanel variant="admin" persistStatus />}
    </div>
  );
};

export default Orders;
