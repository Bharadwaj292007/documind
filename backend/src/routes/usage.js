const express = require('express');
const usageController = require('../controllers/usageController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);
router.get('/me', usageController.me);

module.exports = router;
