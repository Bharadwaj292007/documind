const { Queue } = require('bullmq');
const { connection } = require('../config/redis');

const DOCUMENT_QUEUE_NAME = 'document-processing';

const documentQueue = new Queue(DOCUMENT_QUEUE_NAME, { connection });

async function enqueueDocumentProcessing(documentId) {
  await documentQueue.add(
    'process',
    { documentId: documentId.toString() },
    {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    }
  );
}

module.exports = { documentQueue, enqueueDocumentProcessing, DOCUMENT_QUEUE_NAME };
