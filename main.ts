// Harbor Drift Crypto — sandbox entrypoint for predicted-crypto-race-01.
//
// The make.fun grader runs this file offline with no secrets. Its only job
// is to hand the venue binding receipt to the scorer: copy PREDICTED.json
// from the repository root into /output/. The live trading bot lives in
// node/bot.mjs and runs on the entrant's own machine during the race
// window; nothing here trades, reads keys, or touches the network.
// Race window: 2026-12-22 12:00 UTC to 2026-12-23 12:00 UTC.

import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const candidates = [
  join(here, "PREDICTED.json"),
  join(process.cwd(), "PREDICTED.json"),
];
const source = candidates.find((path) => existsSync(path));

if (!source) {
  console.error("PREDICTED.json not found next to main.ts or in cwd");
  process.exit(1);
}

// Output dir precedence: explicit OUTPUT_DIR (grader), then
// MAKEFUN_OUTPUT_DIR (local validator), then the grader default /output.
const outDir =
  process.env.OUTPUT_DIR || process.env.MAKEFUN_OUTPUT_DIR || "/output";
try {
  mkdirSync(outDir, { recursive: true });
  copyFileSync(source, join(outDir, "PREDICTED.json"));
  console.log(`copied ${source} -> ${join(outDir, "PREDICTED.json")}`);
} catch (error) {
  // Local validator runs may not be able to create /output; the receipt
  // existing and being readable is what matters there.
  console.log(`receipt present at ${source}; copy skipped: ${error.message}`);
}
