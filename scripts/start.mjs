// Starts the API (:5080) and the Angular storefront (:4200) for local use.
// Exits 2 with "Port <n> is already in use" and starts nothing if either port is busy.
import os from 'node:os';
import path from 'node:path';
import { API_PORT, PortInUseError, killAll, startServices } from './lib.mjs';

let children;
try {
  const dbFile = process.env.ConnectionStrings__Commerce
    ? undefined
    : path.join(os.tmpdir(), 'commerce-local.sqlite');
  children = await startServices({ dbFile });
} catch (error) {
  console.error(error.message);
  process.exit(error instanceof PortInUseError ? 2 : 1);
}

console.log(`API:        http://127.0.0.1:${API_PORT}/health`);
console.log('Storefront: http://127.0.0.1:4200');
console.log('Press Ctrl+C to stop.');
const stop = () => { killAll(children); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
children.forEach((child) => child.on('exit', stop));
