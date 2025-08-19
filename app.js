const express = require('express');
const app = express();
const expressLayouts = require('express-ejs-layouts'); // ✅ fix disini
const cors = require('cors');
const path = require('path');

const tokenRoutes = require('./routes/tokenRoutes');
const webRoutes = require('./routes/webRoutes');

const PORT = process.env.PORT || 4000;

// View engine setup
app.use(expressLayouts);
app.set('layout', 'layout');
app.set('layout extractScripts', true);
app.set('layout extractStyles', true);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/', webRoutes);
app.use('/api/tokens', tokenRoutes);

// Health check
app.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'Token Service is running',
        timestamp: new Date().toISOString()
    });
});

// Error handler
app.use((error, req, res, next) => {
    console.error('Server error:', error);
    if (req.accepts('html')) {
        res.status(500).render('error', {
            title: 'Server Error',
            message: 'Internal server error',
            error: error.message
        });
    } else {
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

// 404 handler
app.use((req, res) => {
    if (req.accepts('html')) {
        res.status(404).render('error', {
            title: 'Page Not Found',
            message: 'Halaman tidak ditemukan',
            error: 'The requested page does not exist'
        });
    } else {
        res.status(404).json({
            success: false,
            error: 'Endpoint not found'
        });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Token Service running on http://localhost:${PORT}`);
    console.log(`🌐 Web Interface: http://localhost:${PORT}`);
    console.log(`🔑 Token API: http://localhost:${PORT}/api/tokens`);
});

module.exports = app;
