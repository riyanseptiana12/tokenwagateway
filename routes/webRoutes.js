const express = require('express');
const router = express.Router();
const webController = require('../controllers/webController');

// Dashboard utama
router.get('/', webController.dashboard);

// Session detail
router.get('/session/:sessionId', webController.sessionDetail);

// Generate token form
router.get('/session/:sessionId/generate-token', webController.generateTokenForm);
router.post('/session/:sessionId/generate-token', webController.processGenerateToken);

// Test message form
router.get('/session/:sessionId/test-message', webController.testMessageForm);
router.post('/session/:sessionId/test-message', webController.processTestMessage);

// Deactivate token
router.post('/session/:sessionId/token/:token/deactivate', webController.deactivateToken);

module.exports = router;