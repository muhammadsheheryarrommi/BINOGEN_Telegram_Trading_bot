const express = require('express');
const router = express.Router();
const { getProfile, completeOnboarding } = require('../controllers/userController');
const { telegramAuthMiddleware } = require('../middleware/telegramAuth');

router.get('/profile', telegramAuthMiddleware, getProfile);
router.post('/onboarding-complete', telegramAuthMiddleware, completeOnboarding);

module.exports = router;
