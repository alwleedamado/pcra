/**
 * @pcra/engine — Topology Phase
 * Builds the Directed Acyclic Graph (DAG), validates that all `requires` are
 * met by some `provides`, detects capability conflicts, detects cycles, and
 * produces a deterministic topological instantiation order.
 */
import type { DiscoveredModule } from "./discovery.ts";

export interface TopologyResult {
  /** capability name -> module id that provides it */
  capabilityProviders: Map<string, string>;
  /** module id -> ordered list of module ids to instantiate first */
  orderedIds: string[];
}

export class TopologyError extends Error {}

export function buildTopology(modules: DiscoveredModule[]): TopologyResult {
  const byId = new Map(modules.map((m) => [m.manifest.id, m]));

  // 1. Build capability -> provider map, detecting conflicts.
  const capabilityProviders = new Map<string, string>();
  for (const { manifest } of modules) {
    for (const cap of manifest.provides) {
      const existing = capabilityProviders.get(cap);
      if (existing && existing !== manifest.id) {
        throw new TopologyError(
          `[topology] Capability conflict: "${cap}" is provided by both ` +
            `"${existing}" and "${manifest.id}". Add a replacement policy or rename the capability.`
        );
      }
      capabilityProviders.set(cap, manifest.id);
    }
  }

  // 2. Validate every `requires` is met.
  for (const { manifest } of modules) {
    for (const req of manifest.requires) {
      if (!capabilityProviders.has(req)) {
        throw new TopologyError(
          `[topology] Module "${manifest.id}" requires capability "${req}", ` +
            `but no discovered module provides it.`
        );
      }
    }
  }

  // 3. Build adjacency (edge: provider -> dependent) and detect cycles via DFS.
  const adjacency = new Map<string, string[]>();
  for (const { manifest } of modules) adjacency.set(manifest.id, []);
  for (const { manifest } of modules) {
    for (const req of manifest.requires) {
      const providerId = capabilityProviders.get(req)!;
      adjacency.get(providerId)!.push(manifest.id);
    }
  }

  const WHITE = 0,
    GRAY = 1,
    BLACK = 2;
  const color = new Map<string, number>(modules.map((m) => [m.manifest.id, WHITE]));
  const order: string[] = [];
  const stack: string[] = [];

  function visit(id: string): void {
    color.set(id, GRAY);
    stack.push(id);
    for (const next of adjacency.get(id) ?? []) {
      const c = color.get(next);
      if (c === GRAY) {
        const cycleStart = stack.indexOf(next);
        const cyclePath = [...stack.slice(cycleStart), next].join(" -> ");
        throw new TopologyError(`[topology] Dependency cycle detected: ${cyclePath}`);
      }
      if (c === WHITE) visit(next);
    }
    stack.pop();
    color.set(id, BLACK);
    order.push(id);
  }

  // Visit in deterministic (sorted) order for stable output.
  for (const id of [...byId.keys()].sort()) {
    if (color.get(id) === WHITE) visit(id);
  }

  // `order` is a post-order finish sequence (dependents finish before their
  // providers along a DFS branch), so providers-before-dependents requires reversing it.
  order.reverse();

  return { capabilityProviders, orderedIds: order };
}
