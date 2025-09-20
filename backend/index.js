require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const helmet = require('helmet');
const fs = require('fs');
const path = require('path');

// Import middleware and models
const logger = require('./middleware/logger');
const { authenticateToken } = require('./middleware/auth');
const { generalLimiter, authLimiter, aiLimiter } = require('./middleware/rateLimiter');
const User = require('./models/User');

const app = express();
const port = process.env.PORT || 4000;

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  logger.info('Request received', {
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  next();
});

// Apply general rate limiting
app.use(generalLimiter);

// NOTE: The example below uses the @google/generative-ai package as a placeholder.
// Check the provider's SDK docs and update the usage accordingly for production.
const { GoogleGenerativeAI } = require('@google/generative-ai');

let geminiClient = null;
if (process.env.GEMINI_API_KEY) {
  try {
    geminiClient = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
      .getGenerativeModel({ model: "gemini-1.5-pro" });
    logger.info('Gemini client initialized successfully');
  } catch (e) {
    logger.error('Could not initialize Gemini client', { error: e.message });
  }
} else {
  logger.warn('GEMINI_API_KEY not set. Set it in .env for real Gemini calls.');
}

// Health check endpoint
app.get('/health', (req, res) => {
  logger.info('Health check requested', { ip: req.ip });
  res.json({ 
    ok: true, 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Authentication endpoints
app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { email, password, name } = req.body;

    // Validation
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    const user = await User.create({ email, password, name });
    const token = user.generateToken();

    logger.info('User registered successfully', { userId: user.id, email: user.email });

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: user.toJSON()
    });
  } catch (error) {
    logger.error('Registration failed', { error: error.message, ip: req.ip });
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findByEmail(email);
    if (!user) {
      logger.warn('Login attempt with non-existent email', { email, ip: req.ip });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isValidPassword = await user.validatePassword(password);
    if (!isValidPassword) {
      logger.warn('Login attempt with invalid password', { email, ip: req.ip });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    user.updateLastLogin();
    const token = user.generateToken();

    logger.info('User logged in successfully', { userId: user.id, email: user.email });

    res.json({
      message: 'Login successful',
      token,
      user: user.toJSON()
    });
  } catch (error) {
    logger.error('Login failed', { error: error.message, ip: req.ip });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Protected AI generation endpoint
app.post('/api/generate', authenticateToken, aiLimiter, async (req, res) => {
  const { prompt } = req.body || {};
  
  if (!prompt) {
    logger.warn('Generate request without prompt', { userId: req.user.id, ip: req.ip });
    return res.status(400).json({ error: 'prompt required' });
  }

  if (typeof prompt !== 'string' || prompt.length > 10000) {
    logger.warn('Invalid prompt format or length', { userId: req.user.id, ip: req.ip, promptLength: prompt.length });
    return res.status(400).json({ error: 'Invalid prompt format or length' });
  }

  try {
    logger.info('AI generation request', { userId: req.user.id, promptLength: prompt.length });

    if (!geminiClient) {
      logger.warn('Gemini client not available', { userId: req.user.id });
      return res.json({ 
        text: 'AI service not configured on server. Received prompt: ' + (prompt.slice ? prompt.slice(0,200) : prompt) 
      });
    }

    // Example: using a generic `generateText` method (adjust to SDK)
    const response = await geminiClient.generateContent({ prompt });
    // The SDK's response shape may differ — adapt as necessary.
    const text = response?.response?.text?.() || JSON.stringify(response).slice(0,800);
    
    logger.info('AI generation completed', { userId: req.user.id, responseLength: text.length });
    
    return res.json({ text });
  } catch (e) {
    logger.error('AI generation error', { 
      error: e.message, 
      userId: req.user.id, 
      ip: req.ip 
    });
    return res.status(500).json({ error: 'AI generation error', detail: String(e) });
  }
});

// Get user profile
app.get('/api/user/profile', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user: user.toJSON() });
  } catch (error) {
    logger.error('Profile fetch error', { error: error.message, userId: req.user.id });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  logger.error('Unhandled error', { 
    error: error.message, 
    stack: error.stack, 
    ip: req.ip,
    url: req.url,
    method: req.method
  });
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  logger.warn('404 - Route not found', { url: req.url, method: req.method, ip: req.ip });
  res.status(404).json({ error: 'Route not found' });
});

app.listen(port, () => {
  logger.info(`Voice Gemini backend listening at http://localhost:${port}`, {
    port,
    nodeEnv: process.env.NODE_ENV || 'development'
  });
});
