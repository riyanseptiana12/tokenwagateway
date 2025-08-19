const tokenStorage = require('../models/tokenModel');
const axios = require('axios');

const WHATSAPP_GATEWAY_URL = process.env.WHATSAPP_GATEWAY_URL || 'http://localhost:3000';

class WebController {
    // Dashboard utama - list sessions dari WA Gateway
    async dashboard(req, res) {
        try {
            // Get sessions dari WhatsApp Gateway
            const sessionsResponse = await axios.get(`${WHATSAPP_GATEWAY_URL}/api/sessions`);
            const sessions = sessionsResponse.data.sessions || [];

            // Get semua tokens yang ada
            const allTokens = tokenStorage.getAllTokens();

            // Combine data sessions dengan token info
            const sessionsWithTokens = sessions.map(session => {
                const tokenData = tokenStorage.getTokenBySession(session.sessionId);
                return {
                    ...session,
                    tokenInfo: tokenData ? {
                        token: tokenData.token,
                        limit: tokenData.limit,
                        used: tokenData.used,
                        remaining: tokenData.limit - tokenData.used,
                        isExpired: new Date() > tokenData.expiresAt,
                        expiresAt: tokenData.expiresAt,
                        isActive: tokenData.isActive
                    } : null
                };
            });

            res.render('dashboard', {
                title: 'Token Management Dashboard',
                sessions: sessionsWithTokens,
                totalSessions: sessions.length,
                totalTokens: allTokens.length
            });

        } catch (error) {
            console.error('Dashboard error:', error.message);
            res.render('error', {
                title: 'Error',
                message: 'Failed to load sessions from WhatsApp Gateway',
                error: error.message
            });
        }
    }

    // Detail session dan token management
    async sessionDetail(req, res) {
        try {
            const { sessionId } = req.params;

            // Get session status dari WA Gateway
            const sessionResponse = await axios.get(`${WHATSAPP_GATEWAY_URL}/api/${sessionId}/status`);
            const sessionData = sessionResponse.data;

            // Get token info untuk session ini
            const tokenData = tokenStorage.getTokenBySession(sessionId);

            // Get token history (semua tokens yang pernah dibuat untuk session ini)
            const allTokens = tokenStorage.getAllTokens();
            const sessionTokenHistory = allTokens.filter(token => token.sessionId === sessionId);

            res.render('session-detail', {
                title: `Session: ${sessionId}`,
                sessionId,
                sessionData,
                tokenData,
                tokenHistory: sessionTokenHistory,
                hasActiveToken: !!tokenData && tokenData.isActive && new Date() < tokenData.expiresAt
            });

        } catch (error) {
            console.error('Session detail error:', error.message);
            res.render('error', {
                title: 'Error',
                message: `Failed to load session ${req.params.sessionId}`,
                error: error.message
            });
        }
    }

    // Form untuk generate token baru
    async generateTokenForm(req, res) {
        const { sessionId } = req.params;
        
        res.render('generate-token', {
            title: `Generate Token - ${sessionId}`,
            sessionId
        });
    }

    // Process generate token
    async processGenerateToken(req, res) {
        try {
            const { sessionId } = req.params;
            const { limit, expiryHours, description } = req.body;

            if (!limit) {
                return res.redirect(`/session/${sessionId}/generate-token?error=missing_limit`);
            }

            // Generate token
            const tokenData = tokenStorage.generateToken(
                sessionId, 
                parseInt(limit), 
                parseInt(expiryHours) || 24
            );

            if (description) {
                tokenData.description = description;
            }

            // Send token to WhatsApp Gateway
            try {
                await axios.post(`${WHATSAPP_GATEWAY_URL}/api/${sessionId}/token`, {
                    token: tokenData.token,
                    limit: tokenData.limit,
                    expiryHours: parseInt(expiryHours) || 24
                });
                tokenData.sentToGateway = true;
            } catch (gatewayError) {
                console.error('Failed to send token to gateway:', gatewayError.message);
                tokenData.sentToGateway = false;
            }

            res.redirect(`/session/${sessionId}?success=token_generated`);

        } catch (error) {
            console.error('Generate token error:', error.message);
            res.redirect(`/session/${req.params.sessionId}?error=generate_failed`);
        }
    }

    // Test send message form
    async testMessageForm(req, res) {
        const { sessionId } = req.params;
        const tokenData = tokenStorage.getTokenBySession(sessionId);

        res.render('test-message', {
            title: `Test Message - ${sessionId}`,
            sessionId,
            tokenData
        });
    }

    // Process test message
    async processTestMessage(req, res) {
        try {
            const { sessionId } = req.params;
            const { phoneNumber, messageType, message, template, templateData } = req.body;

            const tokenData = tokenStorage.getTokenBySession(sessionId);
            
            if (!tokenData) {
                return res.redirect(`/session/${sessionId}/test-message?error=no_token`);
            }

            let response;

            if (messageType === 'template' && template) {
                // Parse template data
                const parsedTemplateData = JSON.parse(templateData || '{}');
                
                response = await axios.post(`${WHATSAPP_GATEWAY_URL}/api/${sessionId}/send-template`, {
                    number: phoneNumber,
                    template,
                    templateData: parsedTemplateData,
                    token: tokenData.token
                });
            } else {
                response = await axios.post(`${WHATSAPP_GATEWAY_URL}/api/${sessionId}/send`, {
                    number: phoneNumber,
                    message,
                    token: tokenData.token
                });
            }

            // Update token usage
            if (response.data.success) {
                tokenStorage.incrementUsage(tokenData.token);
            }

            res.redirect(`/session/${sessionId}?success=message_sent`);

        } catch (error) {
            console.error('Test message error:', error.message);
            res.redirect(`/session/${req.params.sessionId}/test-message?error=send_failed&details=${encodeURIComponent(error.message)}`);
        }
    }

    // Deactivate token
    async deactivateToken(req, res) {
        try {
            const { sessionId, token } = req.params;
            
            console.log(`Deactivating token ${token} for session ${sessionId}`);
            
            const tokenData = tokenStorage.deactivateToken(token);
            
            if (tokenData) {
                // Send deactivate request to gateway
                try {
                    const gatewayUrl = `${WHATSAPP_GATEWAY_URL}/api/${sessionId}/token/status`;
                    console.log('Sending deactivate to gateway:', gatewayUrl);
                    
                    await axios.post(gatewayUrl, {
                        active: false
                    }, {
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        timeout: 10000
                    });
                    
                    console.log(`✅ Token ${token} deactivated in gateway for session ${sessionId}`);
                } catch (gatewayError) {
                    console.error('❌ Failed to deactivate token in gateway:', {
                        message: gatewayError.message,
                        status: gatewayError.response?.status,
                        data: gatewayError.response?.data
                    });
                }
            }
            
            res.redirect(`/session/${sessionId}?success=token_deactivated`);
        } catch (error) {
            console.error('Web deactivate error:', error);
            res.redirect(`/session/${req.params.sessionId}?error=deactivate_failed`);
        }
    }
}

module.exports = new WebController();
