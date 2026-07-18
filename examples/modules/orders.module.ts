import { createModule } from "@pcra/core";

export default createModule({
  id: "orders",
  version: "1.0.0",
  provides: ["orders.ledger"],
  requires: ["auth.session", "customer.directory"],
  implementation: "./orders.impl.ts",
  contributes: {
    views: [
      {
        viewPoint: "app.sidebar",
        component: "../views/OrdersList.vue",
        targets: ["web", "desktop"],
        order: 1,
      },
    ],
    apiRoutes: [
      {
        method: "GET",
        path: "/api/v1/orders",
        handlerMethod: "listOrders",
        targets: ["web"],
      },
      {
        method: "POST",
        path: "/api/v1/orders",
        handlerMethod: "createOrder",
        targets: ["web"],
      },
    ],
  },
});
