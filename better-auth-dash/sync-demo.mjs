#!/usr/bin/env node
// Refreshes better-auth-dash/demo/ from better-auth-dashboard/demo/dist.
// Removes the old copy first so hashed assets from earlier builds do not pile up.
// Zero dependencies. Run: node better-auth-dash/sync-demo.mjs [path-to-demo-dist]

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DEMO_SRC = path.resolve(
  __dirname,
  "../../better-auth-dashboard/demo/dist"
);
const demoSrcDir = path.resolve(
  process.argv[2] || process.env.DEMO_SRC || DEFAULT_DEMO_SRC
);
const demoOutDir = path.join(__dirname, "demo");

if (!fs.existsSync(path.join(demoSrcDir, "index.html"))) {
  throw new Error(
    `Missing demo build at ${demoSrcDir}. Run "pnpm build:demo" in better-auth-dashboard first.`
  );
}

fs.rmSync(demoOutDir, { recursive: true, force: true });
fs.cpSync(demoSrcDir, demoOutDir, { recursive: true });

let fileCount = 0;
let totalBytes = 0;
function countFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) countFiles(full);
    else {
      fileCount += 1;
      totalBytes += fs.statSync(full).size;
    }
  }
}
countFiles(demoOutDir);

console.log(
  `Synced ${fileCount} files (${(totalBytes / 1024).toFixed(1)} KB) from ${demoSrcDir} to ${demoOutDir}`
);
