const express = require('express');
const router = express.Router();
const tokenController = require('../controllers/tokenController');

// Generate token baru
router.post('/generate', tokenController.generateToken);

// Get semua tokens
router.get('/', tokenController.getAllTokens);

// Get token info by token
router.get('/:token', tokenController.getTokenInfo);

// Get tokens by session
router.get('/session/:sessionId', tokenController.getTokensBySession);

// Use token (increment usage)
router.post('/use', tokenController.useToken);

// Deactivate token
router.put('/:token/deactivate', tokenController.deactivateToken);

// Delete token
router.delete('/:token', tokenController.deleteToken);

// Send message via WhatsApp Gateway
router.post('/send-message', tokenController.sendMessage);

module.exports = router;