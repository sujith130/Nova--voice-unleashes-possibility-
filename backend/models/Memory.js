"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose = require('mongoose');
const memorySchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    key: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
    tags: { type: [String], default: [] }
}, { timestamps: true });
memorySchema.index({ userId: 1, key: 1 }, { unique: true });
module.exports = mongoose.model('Memory', memorySchema);
