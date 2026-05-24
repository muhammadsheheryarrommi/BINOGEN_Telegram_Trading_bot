const express = require('express');
const router = express.Router();
const { authenticateTelegram } = require('../controllers/authController');

router.post('/telegram', authenticateTelegram);

module.exports = router;
