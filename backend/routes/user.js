const express = require('express');
const router = express.Router();
const { getProfile } = require('../controllers/userController');
const { telegramAuthMiddleware } = require('../middleware/telegramAuth');

router.get('/profile', telegramAuthMiddleware, getProfile);

module.exports = router;
