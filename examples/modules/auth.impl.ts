import type { KernelServices } from "@pcra/kernel";

export interface AuthContext extends KernelServices {}

/** Provides capability: auth.session */
export default class AuthModule {
  constructor(private readonly ctx: AuthContext) {
    this.ctx.logger.info("auth module instantiated");
  }

  getSession(): { userId: string; isAuthenticated: boolean } {
    return { userId: "demo-user", isAuthenticated: true };
  }
}
