/**
 * @pcra/kernel — Invisible Thin Kernel
 *
 * Provides primitive runtime abstractions ONLY: Events, Config, Logger, Lifecycle.
 * Knows nothing about business logic or module discovery. Depends only on @pcra/core types.
 */

// ---------- Events ----------

type Handler<T = unknown> = (payload: T) => void;

export class EventBus {
  private handlers = new Map<string, Set<Handler>>();

  on<T = unknown>(event: string, handler: Handler<T>): () => void {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler as Handler);
    return () => this.off(event, handler as Handler);
  }

  off(event: string, handler: Handler): void {
    this.handlers.get(event)?.delete(handler);
  }

  emit<T = unknown>(event: string, payload?: T): void {
    this.handlers.get(event)?.forEach((h) => h(payload));
  }
}

// ---------- Config ----------

export class ConfigStore {
  constructor(private readonly values: Readonly<Record<string, unknown>> = {}) {}

  get<T = unknown>(key: string, fallback?: T): T {
    return (key in this.values ? (this.values[key] as T) : fallback) as T;
  }

  has(key: string): boolean {
    return key in this.values;
  }
}

// ---------- Logger ----------

export type LogLevel = "debug" | "info" | "warn" | "error";

export class Logger {
  constructor(private readonly scope: string) {}

  private write(level: LogLevel, message: string, meta?: unknown): void {
    const line = `[${level.toUpperCase()}] (${this.scope}) ${message}`;
    // eslint-disable-next-line no-console
    console[level === "debug" ? "log" : level](line, meta ?? "");
  }

  debug(message: string, meta?: unknown): void {
    this.write("debug", message, meta);
  }
  info(message: string, meta?: unknown): void {
    this.write("info", message, meta);
  }
  warn(message: string, meta?: unknown): void {
    this.write("warn", message, meta);
  }
  error(message: string, meta?: unknown): void {
    this.write("error", message, meta);
  }
}

// ---------- Lifecycle ----------

export type LifecycleHook = () => void | Promise<void>;

export class Lifecycle {
  private starts: LifecycleHook[] = [];
  private stops: LifecycleHook[] = [];

  onStart(hook: LifecycleHook): void {
    this.starts.push(hook);
  }

  onStop(hook: LifecycleHook): void {
    this.stops.push(hook);
  }

  async start(): Promise<void> {
    for (const hook of this.starts) await hook();
  }

  async stop(): Promise<void> {
    for (const hook of [...this.stops].reverse()) await hook();
  }
}

/**
 * The Composition Context injected into each module at runtime — generated bootstrap
 * code constructs one of these per module containing exactly the kernel primitives
 * plus the module's resolved capability dependencies (typed by the Generator, not here).
 */
export interface KernelServices {
  events: EventBus;
  config: ConfigStore;
  logger: Logger;
  lifecycle: Lifecycle;
}

export function createKernel(configValues: Record<string, unknown> = {}): KernelServices {
  return {
    events: new EventBus(),
    config: new ConfigStore(configValues),
    logger: new Logger("kernel"),
    lifecycle: new Lifecycle(),
  };
}
