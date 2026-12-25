import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFixtures } from '../apps/web/test/fixtures';

const START_TIMEOUT_MS = 60_000;
const PROBE_TIMEOUT_MS = 1_000;
const PROBE_INTERVAL_MS = 100;
const STOP_TIMEOUT_MS = 5_000;
function availablePort() {
  const server = Bun.serve({ port: 0, fetch: () => new Response() });
  const port = server.port!;
  server.stop(true);
  return port;
}
export async function startIsolatedApp({ compiled = false } = {}) {
  const port = availablePort();
  let frontendPort = availablePort();
  while (port === frontendPort) {
    frontendPort = availablePort();
  }
  const origin = compiled ? `http://localhost:${port}` : `http://localhost:${frontendPort}`;
  const folder = await mkdtemp(join(tmpdir(), 'gmg-isolated-'));
  await createFixtures(folder);
  const setupCode = crypto.randomUUID();
  const command = compiled
    ? [join(import.meta.dir, '../apps/web/dist/app')]
    : ['bun', 'run', '--no-orphans', 'dev'];
  const child = Bun.spawn(command, {
    cwd: join(import.meta.dir, '..'),
    stdout: 'inherit',
    stderr: 'inherit',
    env: {
      ...process.env,
      DATA_FOLDER: folder,
      ADMIN_SETUP_CODE: setupCode,
      NIBRUN_HOSTNAME: '',
      PORT: String(port),
      FRONTEND_PORT: String(frontendPort),
    },
  });
  let stopped = false;
  const stop = async () => {
    if (stopped) {
      return;
    }
    stopped = true;
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), STOP_TIMEOUT_MS);
      try {
        await child.exited;
      } finally {
        clearTimeout(timer);
      }
    }
    await rm(folder, { recursive: true, force: true });
  };
  try {
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error('Isolated application exited before startup.');
      }
      const ready = await fetch(`${origin}/api/health`, {
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      })
        .then((response) => response.ok)
        .catch(() => false);
      if (ready) {
        return { origin, child, stop, setupCode };
      }
      await Bun.sleep(PROBE_INTERVAL_MS);
    }
    throw new Error('Isolated application startup timed out.');
  } catch (error) {
    await stop();
    throw error;
  }
}
