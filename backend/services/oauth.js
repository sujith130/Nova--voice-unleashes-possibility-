"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const { OAuth2Client } = require('google-auth-library');
const client = new OAuth2Client();
async function verifyGoogleIdToken(idToken) {
    if (!idToken) {
        throw new Error('idToken is required');
    }
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience) {
        throw new Error('GOOGLE_CLIENT_ID is not configured');
    }
    const ticket = await client.verifyIdToken({
        idToken,
        audience
    });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload?.sub) {
        throw new Error('Google token missing required claims');
    }
    return {
        email: payload.email,
        name: payload.name || payload.email.split('@')[0],
        sub: payload.sub,
        picture: payload.picture || null
    };
}
module.exports = { verifyGoogleIdToken };
