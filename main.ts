// Meadow Cup: Foxes vs Herons - make.fun submission packer (Node 22+ stdlib only).
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (default /output) and emits dossier.json.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

const PNG_MAGIC = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SHOT_NAME_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function fmtCount(value: number): string {
  return value.toLocaleString('en-US');
}

function readHeaderBytes(filePath: string, length: number): Uint8Array {
  const buf = new Uint8Array(length);
  const handle = openSync(filePath, 'r');
  try {
    readSync(handle, buf, 0, length, 0);
  } finally {
    closeSync(handle);
  }
  return buf;
}

function isPngOrJpeg(head: Uint8Array): boolean {
  const pngMatch = PNG_MAGIC.every((byte, idx) => head[idx] === byte);
  if (pngMatch) return true;
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

function safeIsDir(targetPath: string): boolean {
  try {
    return lstatSync(targetPath).isDirectory();
  } catch {
    return false;
  }
}

function collectGameRefusals(gameDir: string, caps: DossierCaps): string[] {
  const issues: string[] = [];
  if (!safeIsDir(gameDir)) {
    return ['game/: directory is missing (expected static files with game/index.html)'];
  }

  const maxFiles = caps.game_max_files ?? Number.POSITIVE_INFINITY;
  const maxBytes = caps.game_max_bytes ?? Number.POSITIVE_INFINITY;
  const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  let entryCount = 0;
  let totalBytes = 0;
  let indexBytes: number | null = null;
  let indexIsDir = false;
  const longPaths: string[] = [];
  const largestFiles: Array<{ rel: string; size: number }> = [];
  const topCounts = new Map<string, number>();

  const pending: string[] = [''];
  while (pending.length > 0) {
    const relDir = pending.pop()!;
    const absDir = relDir ? join(gameDir, relDir) : gameDir;
    let items;
    try {
      items = readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      issues.push(`game/${relDir}: unable to list directory`);
      continue;
    }

    for (const item of items) {
      const relPath = relDir ? `${relDir}/${item.name}` : item.name;
      const absPath = join(gameDir, relPath);
      const utf8Len = Buffer.byteLength(relPath, 'utf8');
      if (utf8Len > maxPathBytes) {
        longPaths.push(`cap: game/${relPath} path is ${fmtCount(utf8Len)} bytes (max ${fmtCount(maxPathBytes)})`);
      }

      entryCount += 1;
      const topSegment = relPath.split('/')[0] ?? relPath;
      if (relDir) {
        topCounts.set(topSegment, (topCounts.get(topSegment) ?? 0) + 1);
      }

      const info = lstatSync(absPath);
      if (info.isDirectory()) {
        if (relPath === 'index.html') indexIsDir = true;
        pending.push(relPath);
      } else if (info.isFile()) {
        totalBytes += info.size;
        largestFiles.push({ rel: relPath, size: info.size });
        if (relPath === 'index.html') indexBytes = info.size;
      } else {
        issues.push(`game/${relPath}: symlinks and special files are disallowed`);
      }
    }
  }

  if (longPaths.length > 0) {
    issues.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) {
      issues.push(`cap: ${fmtCount(longPaths.length - 5)} more paths exceed ${fmtCount(maxPathBytes)} bytes`);
    }
  }

  if (entryCount > maxFiles) {
    const heaviest = [...topCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => `game/${name}/ (${fmtCount(count)})`)
      .join(', ');
    issues.push(
      `cap: game/ contains ${fmtCount(entryCount)} entries (max ${fmtCount(maxFiles)})${heaviest ? `; top dirs: ${heaviest}` : ''}`,
    );
  }

  if (totalBytes > maxBytes) {
    const biggest = largestFiles
      .sort((a, b) => b.size - a.size)
      .slice(0, 3)
      .map((f) => `game/${f.rel} (${fmtCount(f.size)} bytes)`)
      .join(', ');
    issues.push(`cap: game/ size is ${fmtCount(totalBytes)} bytes (max ${fmtCount(maxBytes)}); largest: ${biggest}`);
  }

  if (indexIsDir) {
    issues.push('game/index.html: expected a regular file, found a directory');
  } else if (indexBytes === null) {
    issues.push('game/index.html: missing entrypoint page');
  } else if (indexBytes > INDEX_HTML_MAX_BYTES) {
    issues.push(`cap: game/index.html is ${fmtCount(indexBytes)} bytes (max ${fmtCount(INDEX_HTML_MAX_BYTES)})`);
  }

  return issues;
}

function collectScreenshotRefusals(shotsDir: string, caps: DossierCaps): string[] {
  const issues: string[] = [];
  if (!safeIsDir(shotsDir)) {
    return ['screenshots/: directory is missing'];
  }

  const maxImages = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
  } catch {
    return ['screenshots/: unable to list directory'];
  }

  if (names.length === 0) {
    issues.push('screenshots/: no image files found');
  } else if (names.length > maxImages) {
    issues.push(`cap: screenshots/ has ${fmtCount(names.length)} files (max ${fmtCount(maxImages)}): ${names.join(', ')}`);
  }

  for (const name of names) {
    if (!SHOT_NAME_PATTERN.test(name)) {
      issues.push(`screenshots/${name}: invalid file name (allowed: letters, digits, . _ -, no leading . or -)`);
    }
    const absPath = join(shotsDir, name);
    const size = lstatSync(absPath).size;
    if (size > maxShotBytes) {
      issues.push(`cap: screenshots/${name} is ${fmtCount(size)} bytes (max ${fmtCount(maxShotBytes)})`);
    }
    const header = readHeaderBytes(absPath, 8);
    if (!isPngOrJpeg(header)) {
      issues.push(`screenshots/${name}: file header is neither PNG nor JPEG`);
    }
  }

  return issues;
}

function formatRefusalSummary(outDir: string, caps: DossierCaps, err: DossierError): string {
  let reasons: string[] = [];
  try {
    reasons = [
      ...collectGameRefusals(join(outDir, 'game'), caps),
      ...collectScreenshotRefusals(join(outDir, 'screenshots'), caps),
    ];
  } catch {
    reasons = [];
  }

  if (reasons.length === 0) {
    return `main.ts: failed to write dossier.json: ${err.message}`;
  }

  const label = reasons.length === 1 ? '1 issue' : `${reasons.length} issues`;
  return [
    `main.ts: dossier.json refused (${label}):`,
    ...reasons.map((line) => `  - ${line}`),
    `(first error from buildDossier: ${err.message})`,
  ].join('\n');
}

function stageAssets(repoRoot: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });

  const destGame = join(outDir, 'game');
  const destShots = join(outDir, 'screenshots');
  const destDossier = join(outDir, 'dossier.json');

  rmSync(destGame, { recursive: true, force: true });
  rmSync(destShots, { recursive: true, force: true });
  rmSync(destDossier, { force: true });

  cpSync(join(repoRoot, 'game'), destGame, { recursive: true });
  mkdirSync(destShots, { recursive: true });

  const srcShots = join(repoRoot, 'screenshots');
  if (existsSync(srcShots)) {
    cpSync(srcShots, destShots, { recursive: true });
  }
}

function run(): void {
  stageAssets(REPO_ROOT, OUTPUT_DIR);
  try {
    const dossierPayload = buildDossier(OUTPUT_DIR, GATE_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierPayload);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(formatRefusalSummary(OUTPUT_DIR, GATE_CAPS, error));
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

run();
