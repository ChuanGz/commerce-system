import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const webDir = path.join(root, 'web');
// 5080 is the documented default; COMMERCE_API_PORT overrides it (e.g. when 5080 is taken).
export const API_PORT = Number(process.env.COMMERCE_API_PORT ?? 5080);
export const WEB_PORT = 4200;
export const HOST = '127.0.0.1';
/** Angular CLI args that point the storefront at a non-default API port. */
export const apiDefineArgs = API_PORT === 5080
  ? []
  : [`--define=COMMERCE_API_BASE_URL='http://${HOST}:${API_PORT}'`];
const isWin = process.platform === 'win32';

export class PortInUseError extends Error {
  constructor(port) {
    super(`Port ${port} is already in use`);
    this.port = port;
  }
}

function canBind(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, HOST);
  });
}

/** Throws PortInUseError for the first busy port. Starts nothing. */
export async function assertPortsFree() {
  for (const port of [API_PORT, WEB_PORT]) {
    if (!(await canBind(port))) throw new PortInUseError(port);
  }
}

/** Runs a command to completion with inherited output. Throws on non-zero exit. */
export function run(command, args, { cwd = root, env = process.env } = {}) {
  console.log(`> ${command} ${args.join(' ')}${cwd === root ? '' : `  (in ${path.relative(root, cwd)})`}`);
  const result = spawnSync(command, args, { cwd, env, stdio: 'inherit', shell: isWin });
  if (result.status !== 0) {
    throw new Error(`Command failed (exit ${result.status ?? result.signal}): ${command} ${args.join(' ')}`);
  }
}

export function spawnService(command, args, { cwd = root, env = process.env } = {}) {
  return spawn(command, args, {
    cwd, env, stdio: ['pipe', 'inherit', 'inherit'], shell: isWin, detached: !isWin,
  });
}

/** Windows: `dotnet run` can leave the app process outside the wrapper's tree; stop the port's listener. */
function killPortOwner(port) {
  if (!isWin || !port) return;
  const out = spawnSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' }).stdout ?? '';
  const pids = new Set();
  for (const line of out.split('\n')) {
    const cols = line.trim().split(/\s+/);
    if (cols[0] === 'TCP' && cols[1] === `${HOST}:${port}` && cols[3] === 'LISTENING') pids.add(cols[4]);
  }
  pids.forEach((pid) => spawnSync('taskkill', ['/pid', pid, '/T', '/F'], { stdio: 'ignore' }));
}

/** Kills the child and its descendants; `port` is the port the service was started on. */
export function killTree(child, port) {
  if (!child || child.pid === undefined) return;
  if (child.exitCode !== null) { killPortOwner(port); return; }
  try {
    if (isWin) {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      process.kill(-child.pid, 'SIGKILL');
    }
  } catch { /* already gone */ }
  killPortOwner(port);
}

export async function waitForHttp(url, timeoutMs, child) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) throw new Error(`Process for ${url} exited early`);
    try {
      const response = await fetch(url);
      if (response.status === 200) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

/**
 * Starts the API and the Angular dev server. Precheck of both ports runs first,
 * so a busy port starts nothing. Returns the child processes.
 */
export async function startServices({ operatorKey, dbFile, noBuild = false }) {
  await assertPortsFree();
  const children = [];
  try {
    const apiEnv = {
      ...process.env,
      ASPNETCORE_URLS: `http://${HOST}:${API_PORT}`,
      ASPNETCORE_ENVIRONMENT: process.env.ASPNETCORE_ENVIRONMENT ?? 'Production',
    };
    if (operatorKey) apiEnv.Commerce__OperatorKey = operatorKey;
    if (dbFile) apiEnv.ConnectionStrings__Commerce = `Data Source=${dbFile}`;
    const apiArgs = ['run', '-c', 'Release', '--no-launch-profile', '--project', 'src/Commerce.Api'];
    if (noBuild) apiArgs.splice(1, 0, '--no-build');
    const api = spawnService('dotnet', apiArgs, { env: apiEnv });
    api.port = API_PORT;
    children.push(api);
    await waitForHttp(`http://${HOST}:${API_PORT}/health`, 60_000, api);

    const web = spawnService('npx', ['ng', 'serve', '--host', HOST, '--port', String(WEB_PORT), ...apiDefineArgs], {
      cwd: webDir,
    });
    web.port = WEB_PORT;
    children.push(web);
    await waitForHttp(`http://${HOST}:${WEB_PORT}/`, 120_000, web);
    return children;
  } catch (error) {
    killAll(children);
    throw error;
  }
}

export function killAll(children) {
  children.forEach((child) => killTree(child, child.port));
}
