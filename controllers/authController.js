const jwt = require('jsonwebtoken');

const generateToken = (req, res) => {
    const { username, quota } = req.body;

    if (!username || !quota) {
        return res.status(400).json({ message: 'username dan quota wajib diisi' });
    }

    const token = jwt.sign({ username, quota }, process.env.SECRET_KEY, { expiresIn: '1h' });

    res.json({ token });
};

const validateToken = (req, res) => {
    const { token } = req.body;

    if (!token) return res.status(401).json({ message: 'Token tidak tersedia' });

    try {
        const decoded = jwt.verify(token, process.env.SECRET_KEY);
        res.json({ valid: true, data: decoded });
    } catch (err) {
        res.status(401).json({ valid: false, message: 'Token tidak valid atau sudah kedaluwarsa' });
    }
};

module.exports = { generateToken, validateToken };
