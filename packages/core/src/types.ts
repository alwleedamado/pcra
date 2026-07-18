/**
 * @pcra/core — types
 * NO dependencies. Pure TypeScript interfaces + the createModule factory.
 */

/** A capability name is an abstract contract identifier, e.g. "auth.session" */
export type CapabilityName = string;

/** Which platform target(s) a contribution applies to. */
export type TargetName = "web" | "desktop" | "mobile" | string;

/** A UI contribution into a declared Extension Point / ViewPoint. */
export interface ViewContribution {
  /** The Extension Point / ViewPoint id this fills, e.g. "app.sidebar" */
  viewPoint: string;
  /** Relative STRING path to a .vue SFC. Manifests must never `import` .vue files directly. */
  component: string;
  /** Targets this contribution is valid for. Omit = all targets. */
  targets?: TargetName[];
  /** Optional replacement policy: if two modules contribute to the same viewPoint+target. */
  replaces?: string;
  /** Ordering weight within a viewPoint (lower = earlier). */
  order?: number;
}

/** An API route contribution, resolved by server-side generators. */
export interface ApiRouteContribution {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  /** Name of the exported handler method on the module's implementation. */
  handlerMethod: string;
  targets?: TargetName[];
}

/** Everything a module can contribute into the composed application. */
export interface Contributions {
  views?: ViewContribution[];
  apiRoutes?: ApiRouteContribution[];
}

/**
 * The strictly typed configuration object defining a module's identity,
 * requires (dependencies), provides (capabilities), and contributes (UI/API extensions).
 */
export interface ModuleManifest {
  /** Globally unique module id, e.g. "customer" */
  id: string;
  /** Semver-ish version string, informational only at this stage. */
  version: string;
  /** Capability names this module needs to be satisfied by some other module's `provides`. */
  requires: CapabilityName[];
  /** Capability names this module satisfies for others. */
  provides: CapabilityName[];
  /** UI / API extensions this module injects into the composed app. */
  contributes: Contributions;
  /**
   * Path (relative to the module file) to the module's runtime implementation.
   * This is what the Generator will statically import into bootstrap.ts.
   */
  implementation: string;
}

/** Input shape accepted by createModule — same as ModuleManifest but with sane defaults. */
export type ModuleManifestInput = Partial<
  Pick<ModuleManifest, "requires" | "provides" | "contributes">
> &
  Pick<ModuleManifest, "id" | "version" | "implementation">;

/**
 * Authoring-time helper. Modules call this and `export default` the result.
 * Per Architectural Invariant #1, the returned manifest is Object.freeze()d,
 * including its nested contribution arrays, to guarantee immutability.
 */
export function createModule(input: ModuleManifestInput): ModuleManifest {
  const manifest: ModuleManifest = {
    id: input.id,
    version: input.version,
    implementation: input.implementation,
    requires: [...(input.requires ?? [])],
    provides: [...(input.provides ?? [])],
    contributes: {
      views: input.contributes?.views ? [...input.contributes.views] : [],
      apiRoutes: input.contributes?.apiRoutes ? [...input.contributes.apiRoutes] : [],
    },
  };

  deepFreeze(manifest);
  return manifest;
}

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === "object") {
    Object.getOwnPropertyNames(obj).forEach((key) => {
      const value = (obj as Record<string, unknown>)[key];
      if (value && typeof value === "object") {
        deepFreeze(value);
      }
    });
    Object.freeze(obj);
  }
  return obj;
}
