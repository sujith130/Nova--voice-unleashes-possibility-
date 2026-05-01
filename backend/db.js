"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose = require('mongoose');
const logger = require('./middleware/logger');
async function connectDatabase() {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        logger.warn('MONGODB_URI not set, running without persistent database');
        return;
    }
    await mongoose.connect(mongoUri);
    logger.info('Connected to MongoDB');
}
module.exports = { connectDatabase };
