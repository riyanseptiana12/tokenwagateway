const tokenStorage = require('../models/tokenModel');
const axios = require('axios');

// Configuration
const WHATSAPP_GATEWAY_URL = process.env.WHATSAPP_GATEWAY_URL || 'http://localhost:3000';

class TokenController {
    constructor() {
        console.log('🔧 TokenController initialized');
        console.log('🔧 WHATSAPP_GATEWAY_URL:', WHATSAPP_GATEWAY_URL);
        console.log('🔧 Current service port: 4000');
    }

    // Generate token baru untuk session
    async generateToken(req, res) {
        try {
            const { sessionId, limit, expiryHours, description } = req.body;

            if (!sessionId || !limit) {
                return res.status(400).json({
                    success: false,
                    error: 'Missing required fields: sessionId, limit'
                });
            }

            // Generate token
            const tokenData = tokenStorage.generateToken(
                sessionId, 
                parseInt(limit), 
                expiryHours || 24
            );

            // Add description if provided
            if (description) {
                tokenData.description = description;
            }

            // Send token to WhatsApp Gateway
            try {
                await this.sendTokenToGateway(sessionId, tokenData.token, tokenData.limit, expiryHours);
                tokenData.sentToGateway = true;
            } catch (gatewayError) {
                console.error('Failed to send token to gateway:', gatewayError.message);
                tokenData.sentToGateway = false;
                tokenData.gatewayError = gatewayError.message;
            }

            res.json({
                success: true,
                message: 'Token generated successfully',
                data: {
                    token: tokenData.token,
                    sessionId: tokenData.sessionId,
                    limit: tokenData.limit,
                    expiresAt: tokenData.expiresAt,
                    sentToGateway: tokenData.sentToGateway
                }
            });

        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    // Send token to WhatsApp Gateway
    async sendTokenToGateway(sessionId, token, limit, expiryHours) {
        const response = await axios.post(`${WHATSAPP_GATEWAY_URL}/api/${sessionId}/token`, {
            token,
            limit,
            expiryHours
        });

        return response.data;
    }

    // Get token info
    async getTokenInfo(req, res) {
        try {
            const { token } = req.params;

            const tokenData = tokenStorage.validateToken(token);

            res.json({
                success: true,
                data: {
                    token: tokenData.token,
                    sessionId: tokenData.sessionId,
                    limit: tokenData.limit,
                    used: tokenData.used,
                    remaining: tokenData.limit - tokenData.used,
                    createdAt: tokenData.createdAt,
                    expiresAt: tokenData.expiresAt,
                    isActive: tokenData.isActive,
                    description: tokenData.description
                }
            });

        } catch (error) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    // Get all tokens
    async getAllTokens(req, res) {
        try {
            const tokens = tokenStorage.getAllTokens();

            const tokenList = tokens.map(token => ({
                token: token.token,
                sessionId: token.sessionId,
                limit: token.limit,
                used: token.used,
                remaining: token.limit - token.used,
                createdAt: token.createdAt,
                expiresAt: token.expiresAt,
                isActive: token.isActive,
                isExpired: new Date() > token.expiresAt,
                description: token.description
            }));

            res.json({
                success: true,
                data: tokenList,
                total: tokenList.length
            });

        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    // Get tokens by session
    async getTokensBySession(req, res) {
        try {
            const { sessionId } = req.params;

            const tokenData = tokenStorage.getTokenBySession(sessionId);

            if (!tokenData) {
                return res.status(404).json({
                    success: false,
                    error: 'No token found for this session'
                });
            }

            res.json({
                success: true,
                data: {
                    token: tokenData.token,
                    sessionId: tokenData.sessionId,
                    limit: tokenData.limit,
                    used: tokenData.used,
                    remaining: tokenData.limit - tokenData.used,
                    createdAt: tokenData.createdAt,
                    expiresAt: tokenData.expiresAt,
                    isActive: tokenData.isActive,
                    isExpired: new Date() > tokenData.expiresAt,
                    description: tokenData.description
                }
            });

        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    // Validate and use token
    async useToken(req, res) {
        try {
            const { token } = req.body;

            if (!token) {
                return res.status(400).json({
                    success: false,
                    error: 'Token is required'
                });
            }

            // Validate token
            const tokenData = tokenStorage.validateToken(token);

            // Increment usage
            const updatedToken = tokenStorage.incrementUsage(token);

            res.json({
                success: true,
                message: 'Token used successfully',
                data: {
                    token: updatedToken.token,
                    sessionId: updatedToken.sessionId,
                    used: updatedToken.used,
                    remaining: updatedToken.limit - updatedToken.used
                }
            });

        } catch (error) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    // Deactivate token
    async deactivateToken(req, res) {
        try {
            const { token } = req.params;
            console.log('🔴 DEACTIVATE START - Token:', token);

            // Validasi token exist
            let tokenData;
            try {
                tokenData = tokenStorage.validateToken(token);
                console.log('✅ Token found:', tokenData.sessionId);
            } catch (validateError) {
                console.log('❌ Token validation failed:', validateError.message);
                return res.status(404).json({
                    success: false,
                    error: 'Token not found or invalid'
                });
            }

            // Deactivate di local storage
            const deactivatedToken = tokenStorage.deactivateToken(token);
            console.log('✅ Token deactivated locally');

            // Send deactivate request to gateway
            try {
                const gatewayUrl = `${WHATSAPP_GATEWAY_URL}/api/${tokenData.sessionId}/token/status`;
                
                console.log('🔍 SENDING DEACTIVATE TO GATEWAY:');
                console.log('- Full URL:', gatewayUrl);
                console.log('- Session ID:', tokenData.sessionId);
                console.log('- Gateway URL base:', WHATSAPP_GATEWAY_URL);
                console.log('- Request body:', { active: false });
                
                const response = await axios.post(gatewayUrl, {
                    active: false
                }, {
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    timeout: 5000
                });
                
                console.log('✅ Gateway response status:', response.status);
                console.log('✅ Gateway response data:', response.data);
                
            } catch (gatewayError) {
                console.error('❌ GATEWAY ERROR DETAILS:');
                console.error('- Error message:', gatewayError.message);
                console.error('- Error code:', gatewayError.code);
                
                if (gatewayError.response) {
                    console.error('- Response status:', gatewayError.response.status);
                    console.error('- Response data:', gatewayError.response.data);
                } else {
                    console.error('- No response received from gateway');
                    console.error('- Request URL:', gatewayError.config?.url);
                }
            }

            res.json({
                success: true,
                message: 'Token deactivated successfully',
                data: {
                    token: deactivatedToken.token,
                    sessionId: deactivatedToken.sessionId,
                    isActive: deactivatedToken.isActive
                }
            });

        } catch (error) {
            console.error('❌ DEACTIVATE ERROR:', error.message);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    // Delete token
    async deleteToken(req, res) {
        try {
            const { token } = req.params;

            const tokenData = tokenStorage.deleteToken(token);

            if (!tokenData) {
                return res.status(404).json({
                    success: false,
                    error: 'Token not found'
                });
            }

            res.json({
                success: true,
                message: 'Token deleted successfully'
            });

        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    // Send message via WhatsApp Gateway
    async sendMessage(req, res) {
        try {
            const { sessionId, phoneNumber, message, token, template, templateData } = req.body;

            if (!sessionId || !phoneNumber || (!message && !template)) {
                return res.status(400).json({
                    success: false,
                    error: 'Missing required fields'
                });
            }

            // Validate token if provided
            if (token) {
                tokenStorage.validateToken(token);
            }

            let response;

            if (template && templateData) {
                // Send template message
                response = await axios.post(`${WHATSAPP_GATEWAY_URL}/api/${sessionId}/send-template`, {
                    number: phoneNumber,
                    template,
                    templateData,
                    token
                });
            } else {
                // Send regular message
                response = await axios.post(`${WHATSAPP_GATEWAY_URL}/api/${sessionId}/send`, {
                    number: phoneNumber,
                    message,
                    token
                });
            }

            // Update token usage if successful
            if (token && response.data.success) {
                tokenStorage.incrementUsage(token);
            }

            res.json({
                success: true,
                message: 'Message sent successfully',
                data: response.data
            });

        } catch (error) {
            if (error.response) {
                res.status(error.response.status).json({
                    success: false,
                    error: error.response.data.error || error.message
                });
            } else {
                res.status(500).json({
                    success: false,
                    error: error.message
                });
            }
        }
    }
}

module.exports = new TokenController();
