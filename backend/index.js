"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const helmet = require('helmet');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const logger = require('./middleware/logger');
const { authenticateToken } = require('./middleware/auth');
const { requireRole } = require('./middleware/rbac');
const { generalLimiter, authLimiter, aiLimiter } = require('./middleware/rateLimiter');
const { validateAuthBody, validateGenerateBody } = require('./middleware/validate');
const { promptSafetyFilter } = require('./middleware/promptSafety');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { connectDatabase } = require('./db');
const { parsePlannerOutput, buildPlannerPrompt, buildAssistantResponse, getMemoryContext } = require('./services/agentEngine');
const { runTool } = require('./services/toolRunner');
const { executeWithRetry, requiresConfirmation } = require('./services/automationExecutor');
const { verifyGoogleIdToken } = require('./services/oauth');
const User = require('./models/User');
const Chat = require('./models/Chat');
const Memory = require('./models/Memory');
const Task = require('./models/Task');
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir))
    fs.mkdirSync(logsDir);
function createGeminiClient() {
    if (!process.env.GEMINI_API_KEY)
        return null;
    return new GoogleGenerativeAI(process.env.GEMINI_API_KEY).getGenerativeModel({
        model: 'gemini-1.5-pro'
    });
}
function createApp() {
    const app = express();
    const geminiClient = createGeminiClient();
    app.use(helmet());
    app.use(cors({
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        credentials: true
    }));
    app.use(bodyParser.json({ limit: '10mb' }));
    app.use(bodyParser.urlencoded({ extended: true }));
    app.use(generalLimiter);
    app.get('/health', (req, res) => {
        res.json({ ok: true, timestamp: new Date().toISOString(), version: '2.0.0' });
    });
    app.post('/api/auth/register', authLimiter, validateAuthBody, async (req, res) => {
        const { email, password, name } = req.body;
        const existing = await User.findByEmail(email);
        if (existing)
            return res.status(409).json({ error: 'User already exists' });
        const user = await User.create({ email, password, name });
        const token = user.generateToken();
        const refreshToken = user.generateRefreshToken();
        user.refreshToken = refreshToken;
        await user.save();
        return res.status(201).json({ token, refreshToken, user: user.publicProfile() });
    });
    app.post('/api/auth/login', authLimiter, validateAuthBody, async (req, res) => {
        const { email, password } = req.body;
        const user = await User.findByEmail(email);
        if (!user || !(await user.validatePassword(password))) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        user.lastLogin = new Date();
        const token = user.generateToken();
        const refreshToken = user.generateRefreshToken();
        user.refreshToken = refreshToken;
        await user.save();
        return res.json({ token, refreshToken, user: user.publicProfile() });
    });
    app.post('/api/auth/refresh', async (req, res) => {
        const { refreshToken } = req.body || {};
        if (!refreshToken)
            return res.status(400).json({ error: 'refreshToken required' });
        let payload;
        try {
            payload = require('jsonwebtoken').verify(refreshToken, process.env.JWT_SECRET);
        }
        catch (error) {
            return res.status(403).json({ error: 'Invalid refresh token' });
        }
        if (payload.type !== 'refresh')
            return res.status(403).json({ error: 'Invalid refresh token' });
        const user = await User.findById(payload.id);
        if (!user || user.refreshToken !== refreshToken) {
            return res.status(403).json({ error: 'Refresh token rejected' });
        }
        return res.json({ token: user.generateToken() });
    });
    app.post('/api/auth/google', authLimiter, async (req, res) => {
        const { idToken } = req.body || {};
        if (!idToken)
            return res.status(400).json({ error: 'idToken required' });
        const googleProfile = await verifyGoogleIdToken(idToken);
        let user = await User.findOne({ oauthSubject: googleProfile.sub });
        if (!user) {
            user = await User.findByEmail(googleProfile.email);
            if (!user) {
                user = await User.create({
                    email: googleProfile.email,
                    password: `${googleProfile.sub}-${Date.now()}`,
                    name: googleProfile.name,
                    authProvider: 'google',
                    oauthSubject: googleProfile.sub
                });
            }
            else {
                user.authProvider = 'google';
                user.oauthSubject = googleProfile.sub;
            }
        }
        user.lastLogin = new Date();
        const token = user.generateToken();
        const refreshToken = user.generateRefreshToken();
        user.refreshToken = refreshToken;
        await user.save();
        return res.json({ token, refreshToken, user: user.publicProfile() });
    });
    app.post('/api/generate', authenticateToken, aiLimiter, validateGenerateBody, promptSafetyFilter, async (req, res) => {
        const userId = req.user.id;
        const userMessage = req.body.prompt.trim();
        let chatId = req.body.chatId || null;
        let history = '';
        let chat = null;
        if (chatId) {
            chat = await Chat.findOne({ _id: chatId, userId });
            history = chat ? chat.messages.map((m) => `${m.role}: ${m.content}`).join('\n') : '';
        }
        const memoryContext = await getMemoryContext(userId, userMessage);
        const plannerPrompt = buildPlannerPrompt({ history, userMessage, memory: memoryContext });
        let text = '';
        if (!geminiClient) {
            text = `AI service not configured. Prompt preview: ${plannerPrompt.slice(0, 200)}`;
        }
        else {
            const response = await geminiClient.generateContent({ contents: [{ role: 'user', parts: [{ text: plannerPrompt }] }] });
            text = response?.response?.text?.() || '';
        }
        const plannerResult = parsePlannerOutput(text);
        let toolCall = null;
        let toolOutput = null;
        if (plannerResult.mode === 'tool') {
            toolCall = { tool: plannerResult.tool, args: plannerResult.args };
            try {
                toolOutput = await runTool(toolCall, userId);
            }
            catch (error) {
                toolOutput = JSON.stringify({
                    tool: toolCall.tool,
                    ok: false,
                    error: error.message
                });
            }
        }
        const finalText = buildAssistantResponse({ plannerResult, toolOutput });
        if (!chat) {
            chat = await Chat.create({ userId, title: userMessage.slice(0, 40), messages: [] });
            chatId = chat.id;
        }
        chat.messages.push({ role: 'user', content: userMessage });
        chat.messages.push({ role: 'assistant', content: finalText });
        await chat.save();
        req.app.get('io')?.emit('action:live', {
            type: toolCall ? 'tool' : 'response',
            tool: toolCall?.tool || null,
            chatId,
            preview: finalText.slice(0, 120),
            at: new Date().toISOString()
        });
        return res.json({ text: finalText, chatId, usedTool: Boolean(toolCall), tool: toolCall?.tool });
    });
    app.get('/api/user/profile', authenticateToken, async (req, res) => {
        const user = await User.findById(req.user.id);
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        return res.json({ user: user.publicProfile() });
    });
    app.get('/api/admin/users', authenticateToken, requireRole('admin'), async (req, res) => {
        const users = await User.find({}).sort({ createdAt: -1 }).limit(100);
        return res.json({
            users: users.map((user) => ({
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                authProvider: user.authProvider
            }))
        });
    });
    app.get('/api/chats', authenticateToken, async (req, res) => {
        const chats = await Chat.find({ userId: req.user.id }).sort({ updatedAt: -1 }).limit(50);
        return res.json({ chats });
    });
    app.get('/api/chats/:chatId', authenticateToken, async (req, res) => {
        const chat = await Chat.findOne({ _id: req.params.chatId, userId: req.user.id });
        if (!chat)
            return res.status(404).json({ error: 'Chat not found' });
        return res.json({ chat });
    });
    app.get('/api/tasks', authenticateToken, async (req, res) => {
        const tasks = await Task.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(100);
        return res.json({ tasks });
    });
    app.patch('/api/tasks/:taskId', authenticateToken, async (req, res) => {
        const allowed = ['pending', 'in_progress', 'completed', 'cancelled'];
        const status = req.body?.status;
        if (!allowed.includes(status))
            return res.status(400).json({ error: 'Invalid status' });
        const task = await Task.findOneAndUpdate({ _id: req.params.taskId, userId: req.user.id }, { status }, { new: true });
        if (!task)
            return res.status(404).json({ error: 'Task not found' });
        return res.json({ task });
    });
    app.get('/api/memory', authenticateToken, async (req, res) => {
        const query = typeof req.query?.query === 'string' ? req.query.query.trim() : '';
        if (!query) {
            const memories = await Memory.find({ userId: req.user.id }).sort({ updatedAt: -1 }).limit(100);
            return res.json({ memories });
        }
        const withMetadata = await getMemoryContext(req.user.id, query, { withMetadata: true, limit: 12 });
        return res.json({ memories: withMetadata.items, context: withMetadata.text, query });
    });
    app.post('/api/memory', authenticateToken, async (req, res) => {
        const { key, value, tags = [] } = req.body || {};
        if (!key || !value)
            return res.status(400).json({ error: 'key and value required' });
        const memory = await Memory.findOneAndUpdate({ userId: req.user.id, key }, { value, tags }, { upsert: true, new: true, setDefaultsOnInsert: true });
        return res.status(201).json({ memory });
    });
    app.post('/api/automation/execute', authenticateToken, async (req, res) => {
        const { type, confirmed = false, ...rest } = req.body || {};
        if (!type)
            return res.status(400).json({ error: 'type required' });
        if (requiresConfirmation(type) && !confirmed) {
            return res.status(400).json({ error: 'Confirmation required for sensitive automation action' });
        }
        const result = await executeWithRetry({
            type,
            ...rest,
            confirmed,
            userId: req.user.id
        }, {
            timeoutMs: 5000,
            maxAttempts: 3
        });
        req.app.get('io')?.emit('action:live', {
            type: 'automation',
            action: type,
            preview: String(result).slice(0, 120),
            at: new Date().toISOString()
        });
        return res.json({ result });
    });
    app.use(errorHandler);
    app.use(notFoundHandler);
    return app;
}
async function start() {
    await connectDatabase();
    const app = createApp();
    const port = process.env.PORT || 4000;
    const server = http.createServer(app);
    const io = new Server(server, {
        cors: { origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }
    });
    io.on('connection', (socket) => {
        logger.info('Socket connected', { socketId: socket.id });
    });
    app.set('io', io);
    server.listen(port, () => logger.info(`Nova backend listening on ${port}`));
}
if (require.main === module) {
    start().catch((error) => {
        logger.error('Startup failed', { error: error.message });
        process.exit(1);
    });
}
module.exports = { createApp };
