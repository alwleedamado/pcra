import type { KernelServices } from "@pcra/kernel";
import type AuthModule from "./auth.impl.ts";

export interface CustomerContext extends KernelServices {
  "auth.session": AuthModule;
}

interface Customer {
  id: string;
  name: string;
}

/** Provides capability: customer.directory. Requires: auth.session */
export default class CustomerModule {
  private readonly customers: Customer[] = [
    { id: "c_1", name: "Alwaleed Trading Co." },
    { id: "c_2", name: "Riyadh Retail Group" },
  ];

  constructor(private readonly ctx: CustomerContext) {
    this.ctx.logger.info("customer module instantiated");
  }

  listCustomers(): Customer[] {
    const session = this.ctx["auth.session"].getSession();
    this.ctx.logger.debug("listCustomers called", { by: session.userId });
    return this.customers;
  }

  getById(id: string): Customer | undefined {
    return this.customers.find((c) => c.id === id);
  }
}
