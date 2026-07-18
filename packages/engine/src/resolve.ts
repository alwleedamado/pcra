/**
 * @pcra/engine — Resolution Phase
 * Filters `contributes` arrays down to a single target (e.g. stripping "web"
 * components from a "mobile" build) and applies replacement policies.
 */
import type { DiscoveredModule } from "./discovery.ts";
import type { ApiRouteContribution, ViewContribution } from "@pcra/core";

export interface ResolvedViewBinding {
  viewPoint: string;
  moduleId: string;
  /** Path to the .vue file, relative to the module's own file. */
  component: string;
  order: number;
}

export interface ResolvedApiRoute extends ApiRouteContribution {
  handlerModule: string;
}

export interface ResolutionResult {
  viewBindings: ResolvedViewBinding[];
  apiRoutes: ResolvedApiRoute[];
}

function appliesToTarget(targets: string[] | undefined, target: string): boolean {
  return !targets || targets.length === 0 || targets.includes(target);
}

export function resolveForTarget(modules: DiscoveredModule[], target: string): ResolutionResult {
  // Gather all view contributions that survive target filtering.
  const candidates: Array<{ contrib: ViewContribution; moduleId: string }> = [];
  for (const { manifest } of modules) {
    for (const contrib of manifest.contributes.views ?? []) {
      if (appliesToTarget(contrib.targets, target)) {
        candidates.push({ contrib, moduleId: manifest.id });
      }
    }
  }

  // Apply replacement policy: a contribution with `replaces: "<moduleId>"` for the
  // same viewPoint removes that module's contribution to that viewPoint.
  const replacedPairs = new Set<string>(); // `${viewPoint}::${replacedModuleId}`
  for (const { contrib, moduleId } of candidates) {
    if (contrib.replaces) {
      replacedPairs.add(`${contrib.viewPoint}::${contrib.replaces}`);
    }
  }
  const surviving = candidates.filter(
    ({ contrib, moduleId }) => !replacedPairs.has(`${contrib.viewPoint}::${moduleId}`)
  );

  // For any viewPoint with multiple surviving contributions, keep all (a viewPoint
  // can host a list — e.g. a sidebar with several entries) but sort by `order`.
  surviving.sort((a, b) => (a.contrib.order ?? 0) - (b.contrib.order ?? 0));

  const viewBindings: ResolvedViewBinding[] = surviving.map(({ contrib, moduleId }) => ({
    viewPoint: contrib.viewPoint,
    moduleId,
    component: contrib.component,
    order: contrib.order ?? 0,
  }));

  const apiRoutes: ResolvedApiRoute[] = [];
  for (const { manifest } of modules) {
    for (const route of manifest.contributes.apiRoutes ?? []) {
      if (appliesToTarget(route.targets, target)) {
        apiRoutes.push({ ...route, handlerModule: manifest.id });
      }
    }
  }

  return { viewBindings, apiRoutes };
}
