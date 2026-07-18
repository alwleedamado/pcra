#!/usr/bin/env node
/**
 * @pcra/cli — the developer tool linking the Engine, IR, and Generators.
 *
 * Usage:
 *   pcra build --root=<dir> --target=<web|desktop|mobile> --out=<dir> [--server]
 */
import path from "node:path";
import { writeFile, mkdir } from "node:fs/promises";
import { CompositionEngine, TopologyError } from "@pcra/engine";
import { writeVueBootstrap } from "@pcra/generator-vue";
import { writeExpressServer } from "@pcra/generator-express";

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const [key, value] = arg.slice(2).split("=");
    out[key] = value ?? true;
  }
  return out;
}

async function build(): Promise<void> {
  const args = parseArgs(process.argv.slice(3));
  const rootDir = path.resolve(String(args.root ?? "examples/modules"));
  const outDir = path.resolve(String(args.out ?? "dist"));
  const target = String(args.target ?? "web");
  const withServer = Boolean(args.server);

  console.log(`\n[pcra] Building target="${target}" from ${rootDir}\n`);

  const engine = new CompositionEngine();

  let ir;
  try {
    ir = await engine.build({ rootDir, target });
  } catch (err) {
    if (err instanceof TopologyError) {
      console.error(`\n✗ Composition failed:\n  ${err.message}\n`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }

  await mkdir(outDir, { recursive: true });
  const irPath = path.join(outDir, `ir.${target}.json`);
  await writeFile(irPath, JSON.stringify(ir, null, 2), "utf8");
  console.log(`✓ IR written        -> ${path.relative(process.cwd(), irPath)}`);

  const bootstrapPath = await writeVueBootstrap(ir, {
    sourceRoot: rootDir,
    outDir,
    target,
  });
  console.log(`✓ Vue bootstrap     -> ${path.relative(process.cwd(), bootstrapPath)}`);

  if (withServer && ir.apiRoutes.length > 0) {
    const serverPath = await writeExpressServer(ir, { sourceRoot: rootDir, outDir });
    console.log(`✓ Express server    -> ${path.relative(process.cwd(), serverPath)}`);
  }

  console.log(
    `\n[pcra] Composed ${ir.orderedModules.length} module(s), ` +
      `${Object.keys(ir.viewBindings).length} view binding(s), ` +
      `${ir.apiRoutes.length} api route(s).\n`
  );
}

async function main(): Promise<void> {
  const command = process.argv[2];
  if (command === "build") {
    await build();
  } else {
    console.log("Usage: pcra build --root=<dir> --target=<web|desktop|mobile> --out=<dir> [--server]");
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
