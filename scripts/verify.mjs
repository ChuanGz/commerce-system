// The one verify command: node scripts/verify.mjs
// build -> dotnet test -> Angular checks -> start API + web -> Playwright smoke -> secret scan.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  API_PORT, PortInUseError, apiDefineArgs, assertPortsFree, killAll, root, run, startServices, webDir,
} from './lib.mjs';
import { scanSecrets } from './check-secrets.mjs';

let children = [];
let tempDir;
let exitCode = 0;
try {
  await assertPortsFree();

  run('dotnet', ['restore', 'Commerce.sln', '--locked-mode']);
  run('dotnet', ['build', 'Commerce.sln', '-c', 'Release', '--no-restore']);
  run('dotnet', ['test', 'Commerce.sln', '-c', 'Release', '--no-build']);

  // Pre-clean with retries: on Windows, scanners can briefly lock files and break npm's own cleanup.
  fs.rmSync(path.join(webDir, 'node_modules'), { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  run('npm', ['ci'], { cwd: webDir });
  run('npm', ['run', 'lint'], { cwd: webDir });
  run('npm', ['run', 'build', ...(apiDefineArgs.length ? ['--', ...apiDefineArgs] : [])], { cwd: webDir });

  const operatorKey = crypto.randomBytes(24).toString('hex');
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'commerce-verify-'));
  children = await startServices({
    operatorKey,
    dbFile: path.join(tempDir, 'commerce.sqlite'),
    noBuild: true,
  });

  // The browser process never receives the operator key.
  const playwrightEnv = { ...process.env, COMMERCE_API_PORT: String(API_PORT), PLAYWRIGHT_JSON_OUTPUT_NAME: 'test-results/results.json' };
  delete playwrightEnv.Commerce__OperatorKey;
  fs.rmSync(path.join(webDir, 'test-results'), { recursive: true, force: true });
  run('npx', ['playwright', 'test', '--reporter=list,json'], { cwd: webDir, env: playwrightEnv });

  const report = JSON.parse(fs.readFileSync(path.join(webDir, 'test-results', 'results.json'), 'utf8'));
  const { expected = 0, unexpected = 0, skipped = 0, flaky = 0 } = report.stats ?? {};
  if (expected !== 1 || unexpected + skipped + flaky !== 0) {
    throw new Error(`Smoke result must be exactly 1 passed, 0 failed/skipped/flaky; got ${JSON.stringify(report.stats)}`);
  }

  const hits = scanSecrets(operatorKey);
  if (hits.length) throw new Error('Secret scan failed:\n' + hits.map((h) => `  - ${h}`).join('\n'));
  console.log('Secret scan passed.');

  const revision = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim();
  const traces = [];
  const collect = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) collect(full);
      else if (entry.name.endsWith('.zip')) traces.push(path.relative(root, full).split(path.sep).join('/'));
    }
  };
  collect(path.join(webDir, 'test-results'));
  const record = [
    '# ECOM-02 smoke run record',
    '',
    '- Command: `node scripts/verify.mjs`',
    `- Revision: ${revision}`,
    '- Date (UTC): ' + new Date().toISOString(),
    '- Test: exactly 1 Playwright test (headless Chromium, retries 0)',
    `- Assertions: storefront heading is visible; the page request to the API \`/health\` on :${API_PORT} returned 200; the status element shows Healthy`,
    `- Result: expected ${expected}, unexpected ${unexpected}, skipped ${skipped}, flaky ${flaky}`,
    '- Secret scan: passed (no operator header name, env name, or key value in dist, trace, or reports)',
    `- Trace: ${traces.join(', ')}`,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(webDir, 'test-results', 'run-record.md'), record);
  console.log('\nVERIFY PASSED. Run record: web/test-results/run-record.md');
} catch (error) {
  console.error(`\nVERIFY FAILED: ${error.message}`);
  exitCode = error instanceof PortInUseError ? 2 : 1;
} finally {
  killAll(children);
  if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
}
process.exit(exitCode);
