# bounty-last-line-deduper

![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg) ![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/rank.svg) ![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/reward.svg)

Hi, this is Aanx Code's entry for make.fun's "Last-Line Deduper" bounty.
The job: when a line shows up more than once, keep only its last
appearance, in the order those last appearances happen.

## How it works

The trick is to read the file backwards, line by line. The first time you
meet a line on the way up, that's its last occurrence — keep it. Meet it
again further up and it's a duplicate, drop it. No sorting, no second pass
over the data to figure out ordering.

A few choices worth mentioning:

- Everything runs on raw bytes. Nothing is decoded to text, so UTF-8,
  CRLF endings, trailing spaces, even invalid byte sequences come out
  exactly as they went in.
- Lines are indexed once (start + length), then checked against a simple
  open-addressed hash table. Short lines are hashed whole; long lines are
  sampled in chunks spread across the line. Sampling too sparsely turned
  out to be a real trap — lines differing only in an unsampled spot all
  hash alike and pile into one slow cluster — so the sampler takes about
  32 chunks, and any hash match still gets a full byte-for-byte compare
  before a line is called a duplicate.
- Output goes into one preallocated buffer, each kept line closed with a
  single newline.

No dependencies, no network, deterministic.

## Run it

```
node main.ts
```

It reads the `.in` file in `$MAKEFUN_INPUT_DIR` (default `/input`) and
writes the matching `.out` file to `$MAKEFUN_OUTPUT_DIR` (default
`/output`).

Local check, correctness cases plus a quick benchmark:

```
node test.mjs
```

---

Entered on [make.fun](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133) · Built by Aanx Code — websites, bots, and server setup, done properly.
