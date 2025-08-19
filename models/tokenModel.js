// Simple in-memory storage untuk token (bisa diganti dengan database)
class TokenStorage {
    constructor() {
        this.tokens = new Map();
        this.sessions = new Map();
    }

    // Generate token baru
    generateToken(sessionId, limit, expiryHours = 24) {
        const token = this.generateRandomToken();
        const tokenData = {
            token,
            sessionId,
            limit,
            used: 0,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + (expiryHours * 60 * 60 * 1000)),
            isActive: true
        };

        this.tokens.set(token, tokenData);
        this.sessions.set(sessionId, token);

        return tokenData;
    }

    // Generate random token
    generateRandomToken() {
        return 'tok_' + Math.random().toString(36).substr(2, 16) + Date.now().toString(36);
    }

    // Validasi token
    validateToken(token) {
        const tokenData = this.tokens.get(token);
        
        if (!tokenData) {
            throw new Error('Token not found');
        }

        if (!tokenData.isActive) {
            throw new Error('Token is inactive');
        }

        if (new Date() > tokenData.expiresAt) {
            throw new Error('Token expired');
        }

        if (tokenData.used >= tokenData.limit) {
            throw new Error('Token limit exceeded');
        }

        return tokenData;
    }

    // Increment usage
    incrementUsage(token) {
        const tokenData = this.tokens.get(token);
        if (tokenData) {
            tokenData.used++;
            this.tokens.set(token, tokenData);
        }
        return tokenData;
    }

    // Get token by session
    getTokenBySession(sessionId) {
        const token = this.sessions.get(sessionId);
        return token ? this.tokens.get(token) : null;
    }

    // Get all tokens
    getAllTokens() {
        return Array.from(this.tokens.values());
    }

    // Deactivate token
    deactivateToken(token) {
        const tokenData = this.tokens.get(token);
        if (tokenData) {
            tokenData.isActive = false;
            this.tokens.set(token, tokenData);
        }
        return tokenData;
    }

    // Delete token
    deleteToken(token) {
        const tokenData = this.tokens.get(token);
        if (tokenData) {
            this.sessions.delete(tokenData.sessionId);
            this.tokens.delete(token);
        }
        return tokenData;
    }
}

module.exports = new TokenStorage();