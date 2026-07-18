# PCRA — Platform Composition Runtime Architecture

A working implementation of the PCRA build-time composition engine, per
`PCRA-AGENT-HANDOFF.md`. Zero runtime IoC/DI, zero runtime reflection —
all dependency resolution and wiring happens at build time and is emitted
as static, explicit TypeScript.

Package manager: **pnpm workspaces** (`pnpm-workspace.yaml`, `workspace:*`
protocol). Type graph: **TypeScript project references** (`tsc -b`) mirroring
the real package dependency graph, with incremental `.tsbuildinfo` caching.

## Structure

```
pnpm-workspace.yaml     packages: ["packages/*"]
tsconfig.base.json      shared compiler options, inherited by every project
tsconfig.json           solution file — `tsc -b` builds the whole reference graph

packages/
  core/                @pcra/core       — ModuleManifest types + createModule() (frozen manifests)
  kernel/              @pcra/kernel     — Invisible Thin Kernel: EventBus, ConfigStore, Logger, Lifecycle
  engine/              @pcra/engine     — Composition Engine: discovery, DAG/topology, target resolution, IR
  generator-vue/       @pcra/generator-vue     — Target Adapter: IR -> Vue bootstrap.ts (web/desktop/mobile)
  generator-express/   @pcra/generator-express — Target Adapter: IR -> Express server.ts (apiRoutes)
  cli/                 @pcra/cli        — `pcra build` links Engine -> IR -> Generators

  each packages/*/tsconfig.json is composite:true and references only
  the packages it actually imports — e.g. generator-vue references
  core + engine, cli references all four.

examples/
  tsconfig.json   its own project-reference node (references core + kernel)
  modules/        auth.module.ts, customer.module.ts, orders.module.ts (+ .impl.ts business logic)
  views/          LoginStatus.vue, CustomerDashboard.vue, OrdersList.vue (string-referenced, never imported by manifests)

types/node-shim.d.ts   Minimal ambient Node types (this sandbox has no network access to install @types/node)
```

## Two build tracks, on purpose

- **Runtime (`tsx`)**: `pcra build`, and every `npm/pnpm run build:*` script,
  runs straight off `.ts` source via `tsx`. Every package's `exports`/`main`
  points at `src/index.ts`, so this needs nothing pre-built.
- **Type graph (`tsc -b`)**: each package's `tsconfig.json` sets
  `composite: true` and `emitDeclarationOnly: true` — `tsc -b` typechecks
  the whole workspace in correct dependency order and emits only `.d.ts`
  (+ `.tsbuildinfo` for incremental caching), never `.js`. It exists to give
  you fast, correct, incrementally-cached typechecking and consumable
  declaration files, without forcing the CLI to run off compiled output.

If you'd rather ship compiled JS too, drop `emitDeclarationOnly` from
`tsconfig.base.json` — but then relative imports need their `.ts` extensions
stripped, since `allowImportingTsExtensions` requires `noEmit` or
`emitDeclarationOnly`.

## Pipeline (matches the handoff doc's Section 4 exactly)

1. **Authoring** — `examples/modules/*.module.ts` call `createModule()`, declaring
   `requires`, `provides`, and `contributes` (views via string paths, never `.vue` imports).
2. **Discovery** — `@pcra/engine` recursively finds `*.module.ts`, dynamically imports each,
   and validates the default export is a frozen `ModuleManifest`.
3. **Topology** — builds a capability → provider map, validates every `requires` is met,
   detects duplicate providers (conflicts) and dependency cycles (DFS), and produces a
   deterministic topological instantiation order.
4. **Resolution** — filters `contributes` by `--target`, applying any `replaces` policy.
5. **IR Generation** — emits the exact JSON shape from the handoff doc's Section 6.
6. **Code Generation** — `@pcra/generator-vue` and `@pcra/generator-express` are "dumb":
   they do zero resolution, just translate the IR into static imports + explicit
   `new Module({ ...context })` instantiations, in IR order.
7. **Runtime** — the emitted `bootstrap.ts` / `server.ts` are plain TypeScript your
   normal bundler (Vite/tsc) compiles — no PCRA code runs in the shipped app.

## Running it

```bash
pnpm install                 # links the workspace packages (needs network to fetch pnpm itself
                              # the first time — this sandbox couldn't verify this exact command,
                              # see note below)

# Web target: generates IR + Vue bootstrap + Express server (has apiRoutes)
pnpm run build:web

# Mobile target: same modules, but views/routes without "mobile" in `targets` are dropped
pnpm run build:mobile

# Typecheck + emit .d.ts across the whole reference graph, incrementally
pnpm run typecheck
```

> **Note on this sandbox:** `pnpm` itself isn't installable here — `corepack`
> needs to fetch the `pnpm` binary from the npm registry, and this environment
> has no network access. Everything *config-level* (workspace protocol,
> `pnpm-workspace.yaml`, project references) was written to the real pnpm
> conventions and is ready to use, but `pnpm install` specifically hasn't been
> exercised in this sandbox. Everything else — the full `tsc -b` project-reference
> build (including incremental no-op reruns) and the `tsx`-driven runtime
> pipeline — was re-run and verified after the migration, using the workspace
> symlinks an earlier `npm install` had already created (pnpm would produce
> equivalent top-level `node_modules/@pcra/*` symlinks itself).

Inspect `dist/ir.web.json` to see the resolved IR, and `dist/bootstrap.ts` /
`dist/server.ts` to see the generated, static, zero-overhead output.

## What's demonstrated

- **`auth` → `customer` → `orders`**: a real 3-module dependency chain
  (`customer` requires `auth.session`; `orders` requires both `auth.session`
  and `customer.directory`). The IR's `orderedModules` and each module's
  `injectedDependencies` reflect the correct topological order.
- **Target filtering**: `auth`'s topbar view and `orders`'s sidebar view are
  scoped to `["web", "desktop"]` — building `--target=mobile` correctly drops
  both, leaving only `customer`'s view binding and zero API routes (all
  `apiRoutes` are `web`-only in the example).
- **Validation, not just happy path** — the engine was exercised against and
  correctly rejects:
  - a 2-module dependency **cycle** (`a` requires `b`, `b` requires `a`)
  - an **unmet `requires`** (module needs a capability nobody provides)
  - a **capability conflict** (two modules both `provides` the same capability)

  All three fail with a clear `[topology] ...` error and a non-zero exit code,
  rather than emitting a broken build.
- **Project references build in correct dependency order** (`core` →
  `kernel`/`engine` → `generator-vue`/`generator-express` → `cli`, `examples`),
  and a second `tsc -b` run is a verified no-op (all projects report
  "up to date").

