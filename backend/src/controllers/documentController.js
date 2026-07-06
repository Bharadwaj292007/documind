const DocumentModel = require('../models/Document');
const Chunk = require('../models/Chunk');
const Workspace = require('../models/Workspace');
const StorageService = require('../services/StorageService');
const { enqueueDocumentProcessing } = require('../jobs/queue');
const AppError = require('../utils/AppError');
const { findOwned } = require('./workspaceController');

async function uploadDocument(req, res, next) {
  try {
    await findOwned(req.params.id, req.user.id); // ownership check

    if (!req.file) {
      throw new AppError('NO_FILE', 'No file was uploaded', 400);
    }

    const doc = await DocumentModel.create({
      workspaceId: req.params.id,
      userId: req.user.id,
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      status: 'processing',
    });

    await enqueueDocumentProcessing(doc._id);

    res.status(201).json({ document: doc });
  } catch (err) {
    next(err);
  }
}

async function listDocuments(req, res, next) {
  try {
    await findOwned(req.params.id, req.user.id);
    const documents = await DocumentModel.find({ workspaceId: req.params.id }).sort({ createdAt: -1 });
    res.json({ documents });
  } catch (err) {
    next(err);
  }
}

async function getStatus(req, res, next) {
  try {
    const doc = await DocumentModel.findOne({ _id: req.params.id, userId: req.user.id });
    if (!doc) throw new AppError('NOT_FOUND', 'Document not found', 404);
    res.json({ status: doc.status, errorMessage: doc.errorMessage });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const doc = await DocumentModel.findOne({ _id: req.params.id, userId: req.user.id });
    if (!doc) throw new AppError('NOT_FOUND', 'Document not found', 404);

    await Promise.all([
      Chunk.deleteMany({ documentId: doc._id }),
      StorageService.delete(doc.filename).catch(() => {}),
      doc.deleteOne(),
    ]);

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadDocument, listDocuments, getStatus, remove };
// Workspace model imported for potential future use (e.g. rename validation)
void Workspace;
