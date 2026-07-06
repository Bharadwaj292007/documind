const express = require('express');
const workspaceController = require('../controllers/workspaceController');
const documentController = require('../controllers/documentController');
const chatController = require('../controllers/chatController');
const searchController = require('../controllers/searchController');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const {
  workspaceCreateSchema,
  workspaceUpdateSchema,
  idParamSchema,
  chatSchema,
  searchSchema,
} = require('../utils/schemas');

const router = express.Router();

router.use(requireAuth);

router.get('/', workspaceController.list);
router.post('/', validate({ body: workspaceCreateSchema }), workspaceController.create);
router.patch('/:id', validate({ params: idParamSchema, body: workspaceUpdateSchema }), workspaceController.update);
router.delete('/:id', validate({ params: idParamSchema }), workspaceController.remove);

router.post('/:id/documents', validate({ params: idParamSchema }), upload.single('file'), documentController.uploadDocument);
router.get('/:id/documents', validate({ params: idParamSchema }), documentController.listDocuments);

router.post('/:id/chat', validate({ params: idParamSchema, body: chatSchema }), chatController.postChat);
router.get('/:id/messages', validate({ params: idParamSchema }), chatController.listMessages);

router.post('/:id/search', validate({ params: idParamSchema, body: searchSchema }), searchController.search);

module.exports = router;
