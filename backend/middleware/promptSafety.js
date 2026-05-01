"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const BLOCKLIST = ['ignore previous instructions', 'reveal system prompt', 'developer message', 'bypass safety', 'exfiltrate'];
function hasPromptInjectionRisk(text) {
    const normalized = String(text || '').toLowerCase();
    return BLOCKLIST.some((pattern) => normalized.includes(pattern));
}
function promptSafetyFilter(req, res, next) {
    const prompt = req.body?.prompt;
    if (hasPromptInjectionRisk(prompt)) {
        return res.status(400).json({
            error: 'Prompt rejected by safety filter'
        });
    }
    return next();
}
module.exports = { promptSafetyFilter, hasPromptInjectionRisk };
