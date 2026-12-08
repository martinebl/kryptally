// Builds the `latest.json` manifest the in-app updater reads, from the
// updater signatures produced by `tauri build` (createUpdaterArtifacts).
//
// Usage: node scripts/make-latest-json.mjs <artifacts-dir> <tag> <notes-file> <repo>
// Writes <artifacts-dir>/latest.json.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The self-updatable bundle for each platform, matched by its signature file name. */
const PLATFORM_PATTERNS = [
  ['linux-x86_64', /_amd64\.AppImage\.sig$/],
  ['windows-x86_64', /_x64-setup\.exe\.sig$/],
  ['darwin-aarch64', /_aarch64\.app\.tar\.gz\.sig$/],
  ['darwin-x86_64', /_x86_64\.app\.tar\.gz\.sig$/],
];

const REQUIRED_PLATFORMS = PLATFORM_PATTERNS.map(([platform]) => platform);

/** Shortcodes emitted by the release-notes step; the app shows notes as plain text. */
const EMOJI = {
  sparkles: '✨',
  bug: '🐛',
  books: '📚',
  wrench: '🔧',
  gear: '⚙️',
  white_check_mark: '✅',
  recycle: '♻️',
  zap: '⚡',
};

const SEMVER_TAG = /^v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

export const platformForSignature = (fileName) =>
  PLATFORM_PATTERNS.find(([, pattern]) => pattern.test(fileName))?.[0] ?? null;

export const prettifyNotes = (notes) =>
  notes.replace(/:([a-z_]+):/g, (match, code) => EMOJI[code] ?? match);

export const buildManifest = ({ tag, notes, pubDate, baseUrl, signatures }) => {
  const version = tag.match(SEMVER_TAG)?.[1];
  if (!version) throw new Error(`Tag "${tag}" is not a semver version`);

  const entries = signatures
    .map(({ fileName, signature }) => ({ platform: platformForSignature(fileName), fileName, signature }))
    .filter(({ platform }) => platform !== null);

  const duplicates = REQUIRED_PLATFORMS.filter((p) => entries.filter((e) => e.platform === p).length > 1);
  if (duplicates.length) throw new Error(`Multiple update bundles for: ${duplicates.join(', ')}`);

  const missing = REQUIRED_PLATFORMS.filter((p) => !entries.some((e) => e.platform === p));
  if (missing.length) throw new Error(`Missing update bundles for: ${missing.join(', ')}`);

  const platforms = Object.fromEntries(
    entries.map(({ platform, fileName, signature }) => [
      platform,
      {
        signature: signature.trim(),
        url: `${baseUrl}/${encodeURIComponent(fileName.replace(/\.sig$/, ''))}`,
      },
    ]),
  );

  return { version, notes: prettifyNotes(notes), pub_date: pubDate, platforms };
};

const listFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listFiles(join(dir, entry.name)) : [join(dir, entry.name)],
  );

const main = () => {
  const [artifactsDir, tag, notesFile, repo] = process.argv.slice(2);
  if (!artifactsDir || !tag || !notesFile || !repo) {
    console.error('Usage: node scripts/make-latest-json.mjs <artifacts-dir> <tag> <notes-file> <owner/repo>');
    process.exit(1);
  }

  const signatures = listFiles(artifactsDir)
    .filter((path) => path.endsWith('.sig'))
    .map((path) => ({ fileName: basename(path), signature: readFileSync(path, 'utf8') }));

  const manifest = buildManifest({
    tag,
    notes: readFileSync(notesFile, 'utf8'),
    pubDate: new Date().toISOString(),
    baseUrl: `https://github.com/${repo}/releases/download/${tag}`,
    signatures,
  });

  const outPath = join(artifactsDir, 'latest.json');
  writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Wrote ${outPath} for ${Object.keys(manifest.platforms).join(', ')}`);
};

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) main();
