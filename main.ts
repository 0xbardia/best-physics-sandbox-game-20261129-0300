// Rubble & Rigging: packaging entry for a 2D physics sandbox. The player rigs up a contraption
// (beams, ropes, wheels, charges) in game/ (static files, ES modules, no network), then lets the
// physics run and watches the rubble fall. This program ships it: it copies game/ and
// screenshots/ from beside this file into the output directory, then writes dossier.json, the
// summary the judge reads, using the vendored make.fun library in ./vendor.
//
// Local run (MAKEFUN_OUTPUT_DIR stands in for /output outside the grader):
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// Preview in a browser with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { closeSync, openSync, readSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

type Root = 'game' | 'app';

const KIB = 1024;
const MIB = 1024 * KIB;

/** Limits the scorer enforces; text_max_bytes shapes the dossier, the rest reject oversized entries. */
const CAPS: DossierCaps = {
  text_max_bytes: 160 * KIB,
  screenshots: { max: 4, max_bytes: 256 * KIB },
  game_max_files: 993,
  game_max_bytes: 48 * MIB,
  game_path_max_bytes: 1000,
};

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

const fmt = (v: number): string => v.toLocaleString('en-US');

function stage(srcRoot: string, outRoot: string): void {
  mkdirSync(outRoot, { recursive: true });
  cpSync(join(srcRoot, 'game'), join(outRoot, 'game'), { recursive: true });
  const shotsOut = join(outRoot, 'screenshots');
  mkdirSync(shotsOut, { recursive: true });
  const shotsSrc = join(srcRoot, 'screenshots');
  if (existsSync(shotsSrc)) cpSync(shotsSrc, shotsOut, { recursive: true });
}

function run(): void {
  const srcRoot = dirname(fileURLToPath(import.meta.url));
  const outRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  stage(srcRoot, outRoot);
  try {
    writeFileSync(join(outRoot, 'dossier.json'), buildDossier(outRoot, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal; list every one so a local run shows them all.
    console.error(refusalReport(outRoot, 'game', CAPS, err));
    process.exitCode = 1;
  }
}

// ---- refusal diagnostics ----

/** Safe lstat-based directory test. */
function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Read a directory listing, recording a problem instead of throwing. */
function listDir(path: string, label: string, problems: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${label} cannot be read`);
    return [];
  }
}

function capFor(caps: DossierCaps, root: Root, key: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined {
  return (caps as unknown as Record<string, number | undefined>)[`${root}_${key}`];
}

/** Walk the game tree as buildDossier does and report count, size, path and index.html problems. */
function checkTree(dir: string, root: Root, caps: DossierCaps, problems: string[]): void {
  const treeDir = join(dir, root);
  if (!isDir(treeDir)) {
    problems.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
    return;
  }
  const maxEntries = capFor(caps, root, 'max_files') ?? Infinity;
  const maxBytes = capFor(caps, root, 'max_bytes') ?? Infinity;
  const maxPath = capFor(caps, root, 'path_max_bytes') ?? GAME_PATH_MAX_BYTES;

  const files: { path: string; bytes: number }[] = [];
  const dirs: string[] = [];
  const longPaths: string[] = [];
  const perTop = new Map<string, number>();
  let entries = 0;

  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    const label = rel === '' ? `${root}/` : `${root}/${rel}/`;
    for (const e of listDir(rel === '' ? treeDir : join(treeDir, rel), label, problems)) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPath) longPaths.push(`dossier cap: ${root}/${path} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPath)})`);
      entries++;
      const st = lstatSync(join(treeDir, path));
      if (st.isDirectory()) {
        dirs.push(path);
        pending.push(path);
      } else if (st.isFile()) {
        files.push({ path, bytes: st.size });
      } else {
        problems.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
      }
      if (rel !== '') {
        const top = path.split('/')[0]!;
        perTop.set(top, (perTop.get(top) ?? 0) + 1);
      }
    }
  }

  problems.push(...longPaths.slice(0, 5));
  if (longPaths.length > 5) problems.push(`dossier cap: ... and ${fmt(longPaths.length - 5)} more paths under ${root}/ over ${fmt(maxPath)} bytes`);

  if (entries > maxEntries) {
    const busiest = [...perTop]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `${root}/${top}/ (${fmt(count)})`);
    const suffix = busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : '';
    problems.push(`dossier cap: ${root}/ has ${fmt(entries)} files and directories (max ${fmt(maxEntries)})${suffix}`);
  }

  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > maxBytes) {
    const biggest = [...files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `${root}/${f.path} (${fmt(f.bytes)} bytes)`);
    problems.push(`dossier cap: ${root}/'s files come to ${fmt(total)} bytes (max ${fmt(maxBytes)}); the largest: ${biggest.join(', ')}`);
  }

  const index = files.find((f) => f.path === 'index.html');
  if (dirs.includes('index.html')) problems.push(`dossier: ${root}/index.html is a directory, not the page`);
  else if (index === undefined) problems.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
  else if (index.bytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: ${root}/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
}

/** Check screenshots/: plain non-dot files in name order, each a PNG or JPEG within the caps. */
function checkShots(dir: string, caps: DossierCaps, problems: string[]): void {
  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }
  const maxCount = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const names = listDir(shotsDir, 'screenshots/', problems)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();

  if (names.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > maxCount) problems.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxCount)}): ${names.join(', ')}`);

  for (const name of names) {
    const path = join(shotsDir, name);
    if (!SHOT_NAME.test(name)) problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    const bytes = lstatSync(path).size;
    if (bytes > maxBytes) problems.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(PNG_MAGIC);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
  }
}

/** Every refusal buildDossier would make of `dir` under `caps`, one line each. */
function dossierRefusals(dir: string, root: Root, caps: DossierCaps): string[] {
  const problems: string[] = [];
  checkTree(dir, root, caps, problems);
  checkShots(dir, caps, problems);
  return problems;
}

/** The stderr text printed when buildDossier refuses: all refusals found, then buildDossier's own message. */
function refusalReport(dir: string, root: Root, caps: DossierCaps, err: Error): string {
  let problems: string[] = [];
  try {
    problems = dossierRefusals(dir, root, caps);
  } catch {
    // A file vanished mid-walk; buildDossier's message below still names the refusal.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  const count = problems.length === 1 ? '1 reason' : `${problems.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${count}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

run();
