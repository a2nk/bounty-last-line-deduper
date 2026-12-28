// Last-Line Deduper — Aanx Code entry for make.fun.
// Backward byte scan with an open-addressed hash table; full byte compare
// on hash matches, so lines stay byte-exact (UTF-8 safe, no decoding).
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function dedup(buf) {
  const n = buf.length;
  if (n === 0) return buf;
  // Collect line starts (line = bytes up to, not including, '\n').
  let cap = 1024;
  let starts = new Int32Array(cap);
  let lines = 0;
  starts[lines++] = 0;
  for (let i = 0; i < n; i++) {
    if (buf[i] === 10 && i + 1 < n) {
      if (lines === cap) {
        const next = new Int32Array(cap * 2);
        next.set(starts);
        starts = next;
        cap *= 2;
      }
      starts[lines++] = i + 1;
    }
  }
  const lineEnd = (idx) =>
    idx + 1 < lines ? starts[idx + 1] - 1 : buf[n - 1] === 10 ? n - 1 : n;

  // Hash table sized to keep load factor under 1/2.
  let size = 1024;
  while (size < lines * 2) size *= 2;
  const mask = size - 1;
  const table = new Int32Array(size); // line index + 1, 0 = empty
  const keep = new Uint8Array(lines);
  let keptBytes = 0;

  // Walk lines backward: first time we see a line is its last occurrence.
  for (let idx = lines - 1; idx >= 0; idx--) {
    const s = starts[idx];
    const e = lineEnd(idx);
    const len = e - s;
    // Sampled hash: up to ~16 bytes spread over the line plus its last
    // byte. Collisions only cost a full byte compare, never correctness.
    let h = 2166136261 ^ len;
    const step = len > 16 ? (len / 16) | 0 : 1;
    for (let i = s; i < e; i += step) {
      h ^= buf[i];
      h = Math.imul(h, 16777619);
    }
    if (len > 0) {
      h ^= buf[e - 1];
      h = Math.imul(h, 16777619);
    }
    let slot = h & mask;
    for (;;) {
      const cur = table[slot];
      if (cur === 0) {
        table[slot] = idx + 1;
        keep[idx] = 1;
        keptBytes += len + 1;
        break;
      }
      const other = cur - 1;
      const os = starts[other];
      const oe = lineEnd(other);
      if (oe - os === len) {
        let same = true;
        for (let i = 0; i < len; i++) {
          if (buf[s + i] !== buf[os + i]) { same = false; break; }
        }
        if (same) break; // duplicate of a later line: drop
      }
      slot = (slot + 1) & mask;
    }
  }

  const out = Buffer.allocUnsafe(keptBytes);
  let pos = 0;
  for (let idx = 0; idx < lines; idx++) {
    if (!keep[idx]) continue;
    const s = starts[idx];
    const e = lineEnd(idx);
    buf.copy(out, pos, s, e);
    pos += e - s;
    out[pos++] = 10;
  }
  return out;
}

mkdirSync(outDir, { recursive: true });
for (const name of readdirSync(inDir)) {
  if (!name.endsWith(".in")) continue;
  const data = readFileSync(inDir + "/" + name);
  writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", dedup(data));
}
