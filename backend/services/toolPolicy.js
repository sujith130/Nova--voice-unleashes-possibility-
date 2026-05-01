"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs = require('fs');
const path = require('path');
const DEFAULT_ALLOWED_TOOLS = ['getTime', 'getDate', 'getWeather', 'createTask', 'openWebsite'];
const DEFAULT_SENSITIVE_TOOLS = ['openWebsite', 'sendEmail'];
function loadToolPolicy() {
    const policyPath = path.join(__dirname, '../../automation/tool-allowlist.json');
    try {
        const raw = fs.readFileSync(policyPath, 'utf8');
        const parsed = JSON.parse(raw);
        return {
            allowedTools: Array.isArray(parsed.allowedTools) ? parsed.allowedTools : DEFAULT_ALLOWED_TOOLS,
            sensitiveToolsRequireConfirmation: Array.isArray(parsed.sensitiveToolsRequireConfirmation)
                ? parsed.sensitiveToolsRequireConfirmation
                : DEFAULT_SENSITIVE_TOOLS
        };
    }
    catch (error) {
        return {
            allowedTools: DEFAULT_ALLOWED_TOOLS,
            sensitiveToolsRequireConfirmation: DEFAULT_SENSITIVE_TOOLS
        };
    }
}
function getPolicy() {
    return loadToolPolicy();
}
function isAllowedTool(toolName) {
    return getPolicy().allowedTools.includes(toolName);
}
function isSensitiveTool(toolName) {
    return getPolicy().sensitiveToolsRequireConfirmation.includes(toolName);
}
module.exports = {
    getPolicy,
    isAllowedTool,
    isSensitiveTool
};
