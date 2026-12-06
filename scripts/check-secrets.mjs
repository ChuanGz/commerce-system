// Scans built output and recorded browser artifacts for operator-key material.
// Usage: node scripts/check-secrets.mjs [operatorKeyValue]  (also exported for verify.mjs)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { root, webDir } from './lib.mjs';

const TEST_KEY_LITERAL = ['operator-test', 'key', '7f3a'].join('-');
const FIXED_NEEDLES = ['x-operator-key', 'commerce__operatorkey'];

function* walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

/** Minimal zip reader (central directory + inflateRaw), enough for Playwright traces. */
function extractZip(zipFile, outDir) {
  const buf = fs.readFileSync(zipFile);
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error(`Not a zip file: ${path.basename(zipFile)}`);
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    const dataStart = localOffset + 30 + buf.readUInt16LE(localOffset + 26) + buf.readUInt16LE(localOffset + 28);
    const raw = buf.subarray(dataStart, dataStart + compSize);
    const data = method === 0 ? raw : zlib.inflateRawSync(raw);
    const target = path.join(outDir, path.basename(zipFile, '.zip') + '-' + i + '-' + path.basename(name));
    fs.writeFileSync(target, data);
  }
}

export function scanSecrets(operatorKey) {
  const hits = [];
  const needles = [...FIXED_NEEDLES];
  if (operatorKey) needles.push(operatorKey.toLowerCase());
  const scanFile = (file) => {
    const text = fs.readFileSync(file).toString('latin1').toLowerCase();
    for (const needle of needles) {
      if (text.includes(needle)) {
        hits.push(`${path.relative(root, file)} contains ${needle === operatorKey?.toLowerCase() ? '<generated key>' : needle}`);
      }
    }
  };

  const dist = path.join(webDir, 'dist');
  if (!fs.existsSync(dist)) hits.push('web/dist is missing: nothing to scan');
  for (const file of walk(dist)) scanFile(file);

  const results = path.join(webDir, 'test-results');
  const zips = [...walk(results)].filter((f) => f.endsWith('.zip'));
  if (zips.length === 0) hits.push('no Playwright trace zip found under web/test-results');
  const extracted = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-scan-'));
  try {
    zips.forEach((zip) => extractZip(zip, extracted));
    for (const file of walk(extracted)) scanFile(file);
    for (const file of walk(results)) if (!file.endsWith('.zip')) scanFile(file);
  } finally {
    fs.rmSync(extracted, { recursive: true, force: true });
  }

  // The test-setup key literal may appear only under tests/.
  const tracked = spawnSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
  for (const rel of tracked) {
    if (rel.startsWith('tests/') || !fs.existsSync(path.join(root, rel))) continue;
    if (fs.readFileSync(path.join(root, rel)).toString('latin1').includes(TEST_KEY_LITERAL)) {
      hits.push(`${rel} contains the test key literal outside tests/`);
    }
  }
  return hits;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const hits = scanSecrets(process.argv[2]);
  if (hits.length) {
    console.error('Secret scan FAILED:\n' + hits.map((h) => `  - ${h}`).join('\n'));
    process.exit(1);
  }
  console.log('Secret scan passed: no operator key material in dist, trace, or reports.');
}
