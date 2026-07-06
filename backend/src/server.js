const http = require('http');
const createApp = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { initSockets } = require('./sockets');

async function main() {
  await connectDB();

  const app = createApp();
  const server = http.createServer(app);

  const io = initSockets(server);
  app.set('io', io);

  server.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[server] DocuMind API listening on port ${env.port}`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[server] Fatal startup error', err);
  process.exit(1);
});
