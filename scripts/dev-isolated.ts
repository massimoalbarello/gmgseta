import { startIsolatedApp } from './isolated-app';

const app = await startIsolatedApp();
const stop = () => {
  void app.stop();
};
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
console.log(`Isolated application: ${app.origin}`);
await app.child.exited;
