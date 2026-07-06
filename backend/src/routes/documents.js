const express = require('express');
const documentController = require('../controllers/documentController');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { idParamSchema } = require('../utils/schemas');

const router = express.Router();

router.use(requireAuth);

router.get('/:id/status', validate({ params: idParamSchema }), documentController.getStatus);
router.delete('/:id', validate({ params: idParamSchema }), documentController.remove);

module.exports = router;
