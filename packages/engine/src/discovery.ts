/**
 * @pcra/engine — Discovery Phase
 * Loads all *.module.ts files under a root directory and extracts their manifests.
 * Runs strictly in Node.js at build time (per Architectural Invariant #2).
 */
import { readdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ModuleManifest } from "@pcra/core";

export interface DiscoveredModule {
  manifest: ModuleManifest;
  /** Absolute path to the *.module.ts file that declared this manifest. */
  absPath: string;
  /** Path relative to the discovery root. */
  relPath: string;
}

async function walk(dir: string, root: string, out: string[]): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      await walk(full, root, out);
    } else if (entry.isFile() && entry.name.endsWith(".module.ts")) {
      out.push(full);
    }
  }
}

/**
 * Discovery Phase: recursively find *.module.ts files, dynamically import each,
 * and validate that the default export is a well-formed, frozen ModuleManifest.
 */
export async function discoverModules(root: string): Promise<DiscoveredModule[]> {
  const files: string[] = [];
  await walk(root, root, files);
  files.sort(); // deterministic ordering

  const discovered: DiscoveredModule[] = [];
  const seenIds = new Set<string>();

  for (const absPath of files) {
    const mod = await import(pathToFileURL(absPath).href);
    const manifest: ModuleManifest | undefined = mod.default;

    if (!manifest || typeof manifest !== "object") {
      throw new Error(
        `[discovery] ${absPath} must have a default export produced by createModule().`
      );
    }
    if (!Object.isFrozen(manifest)) {
      throw new Error(
        `[discovery] ${absPath}: manifest is not frozen. Modules must be built with createModule().`
      );
    }
    if (!manifest.id) {
      throw new Error(`[discovery] ${absPath}: manifest.id is required.`);
    }
    if (seenIds.has(manifest.id)) {
      throw new Error(`[discovery] Duplicate module id "${manifest.id}" (found in ${absPath}).`);
    }
    seenIds.add(manifest.id);

    discovered.push({
      manifest,
      absPath,
      relPath: path.relative(root, absPath),
    });
  }

  return discovered;
}
