"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const jwt = require('jsonwebtoken');
const logger = require('./logger');
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const hasBearerFormat = typeof authHeader === 'string' && authHeader.startsWith('Bearer ');
    const token = hasBearerFormat ? authHeader.split(' ')[1] : null;
    if (!token) {
        logger.warn('Authentication failed: No token provided', { ip: req.ip });
        return res.status(401).json({ error: 'Access token required' });
    }
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            logger.warn('Authentication failed: Invalid token', { ip: req.ip, error: err.message });
            return res.status(403).json({ error: 'Invalid or expired token' });
        }
        req.user = user;
        logger.info('User authenticated successfully', { userId: user.id, ip: req.ip });
        next();
    });
};
module.exports = { authenticateToken };
