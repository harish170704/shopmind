const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { negotiate } = require('../controllers/aiController');

router.post('/negotiate', protect, negotiate);

module.exports = router;
