/**
 * Test runner. Node's built-in assertions only — no framework, consistent
 * with the no-build-step decision from Step 2.
 *
 *   npm install jsdom && node tests/run.mjs
 */
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const here = dirname(fileURLToPath(import.meta.url));
const suites = [
  "wishlist.test.mjs",
  "persistence.test.mjs",
  "views.test.mjs",
  "merge.test.mjs",
  "merge.view.test.mjs",
];

let failed = 0;
for (const suite of suites) {
  console.log(`\n━━━ ${suite} ━━━`);
  const r = spawnSync("node", [join(here, suite)], { stdio: "inherit", cwd: dirname(here) });
  if (r.status !== 0) failed++;
}
console.log(failed ? `\n${failed} suite(s) failed` : "\nAll suites passed");
process.exit(failed ? 1 : 0);
