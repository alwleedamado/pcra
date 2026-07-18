import { createModule } from "@pcra/core";

export default createModule({
  id: "auth",
  version: "1.0.0",
  provides: ["auth.session"],
  requires: [],
  implementation: "./auth.impl.ts",
  contributes: {
    views: [
      {
        viewPoint: "app.topbar",
        component: "../views/LoginStatus.vue",
        targets: ["web", "desktop"],
        order: 0,
      },
    ],
  },
});
