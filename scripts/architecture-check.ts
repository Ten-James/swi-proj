import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const sourceRoot = path.join(process.cwd(), "src");
const lifecycleOwner = path.normalize(path.join(sourceRoot, "lib", "reservation-service.ts"));
const agentOwner = path.normalize(path.join(sourceRoot, "lib", "agent-service.ts"));
// Any receiver (prisma, tx, aliases) plus raw SQL, which bypasses the model delegate.
const mutationPattern =
  /\.reservation\.(?:create|createMany|update|updateMany|delete|deleteMany|upsert)\s*\(|\$executeRaw(?:Unsafe)?\b/g;
// v0.4 (UC5): the Agent catalogue has one writer as well.
const agentMutationPattern = /\.agent\.(?:create|createMany|update|updateMany|delete|deleteMany|upsert)\s*\(/g;

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries
      .filter((entry) => entry.name !== "generated")
      .map(async (entry) => {
        const fullPath = path.join(directory, entry.name);
        if (entry.isDirectory()) return sourceFiles(fullPath);
        return /\.(?:ts|tsx)$/.test(entry.name) ? [fullPath] : [];
      }),
  );
  return nested.flat();
}

/** Every Route Handler file regardless of extension (route.ts/tsx/js/jsx/mjs). */
async function routeFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return routeFiles(fullPath);
      return /^route\.(?:ts|tsx|js|jsx|mjs)$/.test(entry.name) ? [fullPath] : [];
    }),
  );
  return nested.flat();
}

async function main() {
  const violations: string[] = [];
  for (const file of await sourceFiles(sourceRoot)) {
    if (path.normalize(file) === lifecycleOwner) continue;
    const source = await readFile(file, "utf8");
    if (mutationPattern.test(source)) {
      violations.push(path.relative(process.cwd(), file));
    }
    mutationPattern.lastIndex = 0;
  }

  assert.deepEqual(
    violations,
    [],
    `Reservation lifecycle mutation found outside its owner: ${violations.join(", ")}`,
  );

  const agentWriters: string[] = [];
  for (const file of await sourceFiles(sourceRoot)) {
    if (path.normalize(file) === agentOwner) continue;
    if (agentMutationPattern.test(await readFile(file, "utf8"))) {
      agentWriters.push(path.relative(process.cwd(), file));
    }
    agentMutationPattern.lastIndex = 0;
  }
  assert.deepEqual(
    agentWriters,
    [],
    `v0.4: Agent mutation found outside src/lib/agent-service.ts: ${agentWriters.join(", ")}`,
  );

  // C10: every Route Handler must run inside withApiErrors, otherwise a DB outage in it
  // returns an empty 500 and is logged without operation, method or path.
  // Text check: definitions must be `export const M = withApiErrors(`; re-exports
  // (`export { h as GET }`, `export * from`) cannot be verified and are rejected.
  const unguarded: string[] = [];
  const method = "GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS";
  for (const file of await routeFiles(path.join(sourceRoot, "app"))) {
    const source = await readFile(file, "utf8");
    const relative = path.relative(process.cwd(), file);
    for (const match of source.matchAll(
      new RegExp(`export\\s+(?:async\\s+)?(?:function\\s+|const\\s+|let\\s+|var\\s+)(${method})\\b(\\s*=\\s*withApiErrors\\s*\\()?`, "g"),
    )) {
      if (!match[2]) unguarded.push(`${relative} ${match[1]}`);
    }
    for (const match of source.matchAll(/export\s*\{([^}]*)\}/g)) {
      const names = match[1].match(new RegExp(`\\b(${method})\\b`, "g"));
      if (names) unguarded.push(`${relative} re-export ${names.join(",")}`);
    }
    if (/export\s*\*\s*from/.test(source)) unguarded.push(`${relative} export *`);
  }
  assert.deepEqual(
    unguarded,
    [],
    `C10: Route Handlers not wrapped in withApiErrors: ${unguarded.join(", ")}`,
  );

  const ownerSource = await readFile(lifecycleOwner, "utf8");
  assert.match(ownerSource, /prisma\.\$transaction\s*\(/, "Lifecycle owner must enforce transaction boundaries");
  const policySource = await readFile(path.join(sourceRoot, "lib", "reservation-policy.ts"), "utf8");
  assert.doesNotMatch(
    policySource,
    /^\s*import\b|\brequire\s*\(|\bimport\s*\(/m,
    "C05: reservation-policy must stay pure (no imports: no Prisma, service, HTTP or framework dependency)",
  );
  console.log("C03 architecture check PASSED");
  console.log("Rule: only src/lib/reservation-service.ts may persist Reservation lifecycle changes.");
  console.log("Rule (C05): src/lib/reservation-policy.ts has no imports (pure domain rules).");
  console.log("Rule (C10): every Route Handler export is wrapped in withApiErrors.");
  console.log("Rule (v0.4): only src/lib/agent-service.ts may persist Agent catalogue changes.");
}

main().catch((error) => {
  console.error("C03 architecture check FAILED");
  console.error(error);
  process.exit(1);
});
