// Local correctness + benchmark check for the Last-Line Deduper entry.
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert";

const here = new URL(".", import.meta.url).pathname;

function run(input) {
  const inDir = mkdtempSync(tmpdir() + "/dedup-in-");
  const outDir = mkdtempSync(tmpdir() + "/dedup-out-");
  writeFileSync(inDir + "/case.in", input);
  execFileSync(process.execPath, [here + "main.ts"], {
    env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir },
  });
  return readFileSync(outDir + "/case.out");
}

function reference(input) {
  const text = input.toString("utf8");
  const lines = text.endsWith("\n") ? text.slice(0, -1).split("\n") : text.split("\n");
  const last = new Map();
  lines.forEach((line, i) => last.set(line, i));
  const kept = [...last.entries()].sort((a, b) => a[1] - b[1]).map(([l]) => l);
  return Buffer.from(kept.join("\n") + "\n", "utf8");
}

const cases = [
  "a\nb\na\nc\nb\n",
  "only\n",
  "\n",
  "\n\n\n",
  "x\nx\nx\n",
  "héllo\nwörld\nhéllo\n",
  "trailing space \ntrailing space\ntrailing space \n",
  "a\r\nb\na\r\n",
  Array.from({ length: 5000 }, (_, i) => "line-" + (i % 700)).join("\n") + "\n",
];
for (const c of cases) {
  const input = Buffer.from(c, "utf8");
  assert.deepEqual(run(input), reference(input), "mismatch for " + JSON.stringify(c.slice(0, 40)));
}
console.log("correctness: " + cases.length + " cases passed");

// Benchmark: 200k lines drawn from 20k distinct lines.
const big = Buffer.from(
  Array.from({ length: 200000 }, (_, i) => "key-" + ((i * 2654435761) % 20000) + "-payload").join("\n") + "\n",
  "utf8",
);
const t0 = performance.now();
const out = run(big);
const ms = performance.now() - t0;
assert.deepEqual(out, reference(big));
console.log(`benchmark: 200k lines, ${(big.length / 1e6).toFixed(1)} MB in, ${(out.length / 1e6).toFixed(2)} MB out, ${ms.toFixed(0)} ms wall (incl. node start)`);
