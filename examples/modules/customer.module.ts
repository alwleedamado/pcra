import { createModule } from "@pcra/core";

export default createModule({
  id: "customer",
  version: "1.0.0",
  provides: ["customer.directory"],
  requires: ["auth.session"],
  implementation: "./customer.impl.ts",
  contributes: {
    views: [
      {
        viewPoint: "app.sidebar",
        component: "../views/CustomerDashboard.vue",
        targets: ["web", "desktop", "mobile"],
        order: 0,
      },
    ],
    apiRoutes: [
      {
        method: "GET",
        path: "/api/v1/customers",
        handlerMethod: "listCustomers",
        targets: ["web"],
      },
    ],
  },
});
