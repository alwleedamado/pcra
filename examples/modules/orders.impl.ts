import type { KernelServices } from "@pcra/kernel";
import type AuthModule from "./auth.impl.ts";
import type CustomerModule from "./customer.impl.ts";

export interface OrdersContext extends KernelServices {
  "auth.session": AuthModule;
  "customer.directory": CustomerModule;
}

interface Order {
  id: string;
  customerId: string;
  total: number;
}

/** Provides capability: orders.ledger. Requires: auth.session, customer.directory */
export default class OrdersModule {
  private readonly orders: Order[] = [{ id: "o_1", customerId: "c_1", total: 249.5 }];

  constructor(private readonly ctx: OrdersContext) {
    this.ctx.logger.info("orders module instantiated");
  }

  listOrders(): Order[] {
    return this.orders;
  }

  createOrder(input: { customerId: string; total: number }): Order {
    const customer = this.ctx["customer.directory"].getById(input.customerId);
    if (!customer) throw new Error(`Unknown customer: ${input.customerId}`);
    const order: Order = { id: `o_${this.orders.length + 1}`, ...input };
    this.orders.push(order);
    this.ctx.events.emit("orders.created", order);
    return order;
  }
}
