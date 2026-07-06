const IORedis = require('ioredis');
const env = require('./env');

// BullMQ requires this option on the connection it manages.
const connection = new IORedis(env.redisUrl, {
  maxRetriesPerRequest: null,
});

connection.on('error', (err) => {
  // eslint-disable-next-line no-console
  console.error('[redis] connection error', err.message);
});

module.exports = { connection };
