"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
function validateAuthBody(req, res, next) {
    const { email, password, name } = req.body || {};
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({ error: 'Invalid email format' });
    }
    if (req.path.includes('register') && !name) {
        return res.status(400).json({ error: 'Name is required' });
    }
    if (name && (typeof name !== 'string' || name.trim().length < 2)) {
        return res.status(400).json({ error: 'Name must be at least 2 characters long' });
    }
    if (typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return res.status(400).json({ error: 'Password must contain at least one letter and one number' });
    }
    return next();
}
function validateGenerateBody(req, res, next) {
    const { prompt } = req.body || {};
    if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ error: 'prompt required' });
    }
    if (prompt.length > 10000) {
        return res.status(400).json({ error: 'Prompt too long' });
    }
    req.body.prompt = prompt.trim();
    return next();
}
module.exports = { validateAuthBody, validateGenerateBody };
