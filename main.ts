// Last-Line Deduper — Aanx Code entry for make.fun.
//
// Idea is simple: walk the lines from the bottom up. The first time a line
// shows up on that walk is its last occurrence, so keep that one and drop
// every earlier copy. Everything works on raw bytes — nothing gets decoded,
// so UTF-8 (or any other encoding) comes out exactly as it went in.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function dedup(buf) {
  const n = buf.length;
  if (n === 0) return buf;

  // Index the lines first: where each one starts and how long it is.
  // indexOf does the newline hunt in native code, much faster than a
  // byte-by-byte loop in JS.
  let cap = 1024;
  let starts = new Int32Array(cap);
  let lens = new Int32Array(cap);
  let lines = 0;
  let pos = 0;
  for (;;) {
    const nl = buf.indexOf(10, pos);
    const end = nl === -1 ? n : nl;
    if (lines === cap) {
      const nextStarts = new Int32Array(cap * 2);
      const nextLens = new Int32Array(cap * 2);
      nextStarts.set(starts);
      nextLens.set(lens);
      starts = nextStarts;
      lens = nextLens;
      cap *= 2;
    }
    starts[lines] = pos;
    lens[lines] = end - pos;
    lines++;
    if (nl === -1 || nl + 1 >= n) break;
    pos = nl + 1;
  }

  // Open-addressed hash table, sized so it stays at most half full.
  // Each slot remembers the line's hash too, so most probes can skip the
  // byte compare entirely.
  let size = 1024;
  while (size < lines * 2) size *= 2;
  const mask = size - 1;
  const table = new Int32Array(size); // line index + 1, 0 = empty
  const hashes = new Int32Array(size);
  const keep = new Uint8Array(lines);
  let keptBytes = 0;

  for (let idx = lines - 1; idx >= 0; idx--) {
    const s = starts[idx];
    const len = lens[idx];
    const e = s + len;

    // Short lines get hashed whole. Long ones are sampled at a few spread
    // spots (4 bytes at a time) plus the tail — a hash collision only ever
    // costs a full byte compare below, never correctness.
    let h = (2166136261 ^ len) | 0;
    if (len <= 24) {
      for (let i = s; i < e; i++) {
        h ^= buf[i];
        h = Math.imul(h, 16777619);
      }
    } else {
      // ~32 chunks spread over the whole line. Sampling too sparsely is a
      // trap: lines that differ only in an unsampled spot all hash the
      // same and pile into one giant probe cluster.
      const step = Math.max(4, ((len / 32) | 0) & ~3);
      for (let i = s; i + 4 <= e; i += step) {
        h ^= buf.readInt32LE(i);
        h = Math.imul(h, 16777619);
      }
      h ^= buf.readInt32LE(e - 4);
      h = Math.imul(h, 16777619);
    }

    let slot = h & mask;
    for (;;) {
      const cur = table[slot];
      if (cur === 0) {
        table[slot] = idx + 1;
        hashes[slot] = h;
        keep[idx] = 1;
        keptBytes += len + 1;
        break;
      }
      if (hashes[slot] === h) {
        const other = cur - 1;
        if (lens[other] === len) {
          const os = starts[other];
          let same = true;
          for (let i = 0; i < len; i++) {
            if (buf[s + i] !== buf[os + i]) { same = false; break; }
          }
          if (same) break; // an identical line already kept below: drop
        }
      }
      slot = (slot + 1) & mask;
    }
  }

  // One preallocated output buffer, kept lines copied in original order,
  // each closed with a single newline.
  const out = Buffer.allocUnsafe(keptBytes);
  let at = 0;
  for (let idx = 0; idx < lines; idx++) {
    if (!keep[idx]) continue;
    const s = starts[idx];
    const len = lens[idx];
    buf.copy(out, at, s, s + len);
    at += len;
    out[at++] = 10;
  }
  return out;
}

mkdirSync(outDir, { recursive: true });
for (const name of readdirSync(inDir)) {
  if (!name.endsWith(".in")) continue;
  const data = readFileSync(inDir + "/" + name);
  writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", dedup(data));
}
