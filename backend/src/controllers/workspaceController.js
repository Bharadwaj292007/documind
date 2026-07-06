const Workspace = require('../models/Workspace');
const DocumentModel = require('../models/Document');
const Chunk = require('../models/Chunk');
const Message = require('../models/Message');
const StorageService = require('../services/StorageService');
const AppError = require('../utils/AppError');

async function list(req, res, next) {
  try {
    const workspaces = await Workspace.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json({ workspaces });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const workspace = await Workspace.create({ userId: req.user.id, name: req.body.name });
    res.status(201).json({ workspace });
  } catch (err) {
    next(err);
  }
}

async function findOwned(workspaceId, userId) {
  const workspace = await Workspace.findOne({ _id: workspaceId, userId });
  if (!workspace) {
    throw new AppError('NOT_FOUND', 'Workspace not found', 404);
  }
  return workspace;
}

async function update(req, res, next) {
  try {
    const workspace = await findOwned(req.params.id, req.user.id);
    workspace.name = req.body.name;
    await workspace.save();
    res.json({ workspace });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const workspace = await findOwned(req.params.id, req.user.id);

    const docs = await DocumentModel.find({ workspaceId: workspace._id });
    await Promise.all(docs.map((d) => StorageService.delete(d.filename).catch(() => {})));

    await Promise.all([
      Chunk.deleteMany({ workspaceId: workspace._id }),
      DocumentModel.deleteMany({ workspaceId: workspace._id }),
      Message.deleteMany({ workspaceId: workspace._id }),
      workspace.deleteOne(),
    ]);

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, update, remove, findOwned };
