"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const logger = require('./logger');
function errorHandler(error, req, res, next) {
    logger.error('Unhandled error', {
        error: error.message,
        stack: error.stack,
        ip: req.ip,
        url: req.url,
        method: req.method
    });
    res.status(500).json({ error: 'Internal server error' });
}
function notFoundHandler(req, res) {
    logger.warn('404 - Route not found', { url: req.url, method: req.method, ip: req.ip });
    res.status(404).json({ error: 'Route not found' });
}
module.exports = { errorHandler, notFoundHandler };
