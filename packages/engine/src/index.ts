/**
 * @pcra/engine — Composition Engine
 * The build-time orchestrator. Runs strictly in Node.js (Architectural Invariant #2).
 * Discovers manifests, builds the DAG, resolves the target, and emits the IR.
 */
import path from "node:path";
import { discoverModules, type DiscoveredModule } from "./discovery.ts";
import { buildTopology, TopologyError } from "./dag.ts";
import { resolveForTarget } from "./resolve.ts";
import type { IntermediateRepresentation, IRViewBinding } from "./ir.ts";

export { TopologyError } from "./dag.ts";
export type { DiscoveredModule } from "./discovery.ts";
export type {
  IntermediateRepresentation,
  IROrderedModule,
  IRViewBinding,
  IRApiRoute,
} from "./ir.ts";

export interface BuildOptions {
  /** Root directory to scan recursively for *.module.ts files. */
  rootDir: string;
  /** Platform target, e.g. "web" | "desktop" | "mobile". */
  target: string;
}

/** Resolve a manifest-relative path (declared relative to the module's own file) to a root-relative posix path. */
function toRootRelative(root: string, moduleAbsPath: string, declaredRelPath: string): string {
  const absTarget = path.resolve(path.dirname(moduleAbsPath), declaredRelPath);
  const rel = path.relative(root, absTarget).split(path.sep).join("/");
  return rel.startsWith(".") ? rel : `./${rel}`;
}

export class CompositionEngine {
  async build(options: BuildOptions): Promise<IntermediateRepresentation> {
    const { rootDir, target } = options;

    // 2. Discovery Phase
    const modules: DiscoveredModule[] = await discoverModules(rootDir);
    if (modules.length === 0) {
      throw new Error(`[engine] No *.module.ts files found under ${rootDir}`);
    }

    // 3. Topology Phase (validates requires/provides, detects cycles + conflicts)
    let topology;
    try {
      topology = buildTopology(modules);
    } catch (err) {
      if (err instanceof TopologyError) throw err;
      throw err;
    }

    // 4. Resolution Phase (target filtering + replacement policy)
    const resolution = resolveForTarget(modules, target);

    // 5. IR Generation
    const byId = new Map(modules.map((m) => [m.manifest.id, m]));

    const orderedModules = topology.orderedIds.map((id) => {
      const discovered = byId.get(id)!;
      const injectedDependencies: Record<string, string> = {};
      for (const cap of discovered.manifest.requires) {
        injectedDependencies[cap] = topology.capabilityProviders.get(cap)!;
      }
      return {
        id,
        importPath: toRootRelative(rootDir, discovered.absPath, discovered.manifest.implementation),
        injectedDependencies,
      };
    });

    const viewBindings: Record<string, IRViewBinding> = {};
    for (const binding of resolution.viewBindings) {
      const discovered = byId.get(binding.moduleId)!;
      // A viewPoint can host multiple contributions; last-writer-in-order wins the
      // single-slot shape from the spec, but we keep a `+n` suffix note via order.
      const key = binding.viewPoint;
      const importPath = toRootRelative(rootDir, discovered.absPath, binding.component);
      if (viewBindings[key]) {
        // Multiple contributions to the same viewPoint: keep the composite by
        // namespacing subsequent ones, so nothing is silently dropped.
        viewBindings[`${key}#${binding.moduleId}`] = {
          importPath,
          moduleId: binding.moduleId,
          order: binding.order,
        };
      } else {
        viewBindings[key] = { importPath, moduleId: binding.moduleId, order: binding.order };
      }
    }

    const apiRoutes = resolution.apiRoutes.map((r) => ({
      method: r.method,
      path: r.path,
      handlerModule: r.handlerModule,
      handlerMethod: r.handlerMethod,
    }));

    return { target, orderedModules, viewBindings, apiRoutes };
  }
}
