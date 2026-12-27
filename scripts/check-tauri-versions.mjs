#!/usr/bin/env node
// Fails when a Tauri crate and its npm package are on different major.minor
// versions (`tauri` and `@tauri-apps/api`, `tauri-plugin-<name>` and
// `@tauri-apps/plugin-<name>`), the same check `tauri build` makes before it
// builds anything. CI runs it so a dependency update that moves only one side
// fails the pull request instead of the release.
//
//   node scripts/check-tauri-versions.mjs

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// [[package]] blocks of Cargo.lock: name → version.
const crates = new Map();
for (const block of readFileSync(join(ROOT, 'src-tauri', 'Cargo.lock'), 'utf8').split('[[package]]')) {
  const name = block.match(/^name = "([^"]+)"$/m)?.[1];
  const version = block.match(/^version = "([^"]+)"$/m)?.[1];
  if (name && version) crates.set(name, version);
}

// Direct dependencies of the root importer in pnpm-lock.yaml: name → version.
const lock = readFileSync(join(ROOT, 'pnpm-lock.yaml'), 'utf8');
const root = lock.match(/^importers:\n\n {2}\.:\n([\s\S]*?)(?=\n\S|\n {2}\S)/m)?.[1] ?? '';
const npm = new Map();
for (const [, name, version] of root.matchAll(/^ {6}'?(@tauri-apps\/[^':]+)'?:\n {8}specifier: .*\n {8}version: ([^\s(]+)/gm)) {
  npm.set(name, version);
}

const pairs = [['tauri', '@tauri-apps/api']];
for (const name of npm.keys()) {
  const plugin = name.match(/^@tauri-apps\/plugin-(.+)$/)?.[1];
  if (plugin) pairs.push([`tauri-plugin-${plugin}`, name]);
}

const minor = (version) => version.split('.').slice(0, 2).join('.');
const mismatches = [];
let pairCount = 0;
for (const [crate, pkg] of pairs) {
  if (!crates.has(crate) || !npm.has(pkg)) continue;
  pairCount += 1;
  if (minor(crates.get(crate)) !== minor(npm.get(pkg))) {
    mismatches.push(`${crate} ${crates.get(crate)} : ${pkg} ${npm.get(pkg)}`);
  }
}

if (pairCount === 0) {
  console.error('No Tauri crate and npm package pairs found; the lockfile formats may have changed.');
  process.exit(1);
}
if (mismatches.length) {
  console.error('Tauri crates and npm packages must be on the same major.minor version (`tauri build` fails otherwise):');
  for (const line of mismatches) console.error(`  ${line}`);
  process.exit(1);
}
console.log(`Tauri crates and npm packages match (${pairCount} pairs).`);
