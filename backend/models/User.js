"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6 },
    name: { type: String, required: true, trim: true },
    mode: {
        type: String,
        enum: ['student', 'professional'],
        default: 'professional'
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    authProvider: {
        type: String,
        enum: ['local', 'google'],
        default: 'local'
    },
    oauthSubject: { type: String, default: null, index: true },
    preferences: {
        voice: { type: String, default: 'default' },
        language: { type: String, default: 'en-US' }
    },
    refreshToken: { type: String, default: null },
    lastLogin: { type: Date, default: null }
}, { timestamps: true });
userSchema.pre('save', async function hashPassword(next) {
    if (!this.isModified('password'))
        return next();
    this.password = await bcrypt.hash(this.password, 12);
    next();
});
userSchema.methods.validatePassword = function validatePassword(password) {
    return bcrypt.compare(password, this.password);
};
userSchema.methods.generateToken = function generateToken() {
    return jwt.sign({ id: this.id, email: this.email, role: this.role || 'user' }, process.env.JWT_SECRET, {
        expiresIn: '15m'
    });
};
userSchema.methods.generateRefreshToken = function generateRefreshToken() {
    return jwt.sign({ id: this.id, email: this.email, role: this.role || 'user', type: 'refresh' }, process.env.JWT_SECRET, {
        expiresIn: '7d'
    });
};
userSchema.methods.publicProfile = function publicProfile() {
    return {
        id: this.id,
        email: this.email,
        name: this.name,
        mode: this.mode,
        role: this.role,
        authProvider: this.authProvider,
        preferences: this.preferences,
        createdAt: this.createdAt,
        lastLogin: this.lastLogin
    };
};
userSchema.statics.findByEmail = function findByEmail(email) {
    return this.findOne({ email: email.toLowerCase() });
};
module.exports = mongoose.model('User', userSchema);
