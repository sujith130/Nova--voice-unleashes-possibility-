"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const Memory = require('../models/Memory');
const { getPolicy } = require('./toolPolicy');
function normalizeTokens(input) {
    return String(input || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(Boolean);
}
function scoreMemory(memory, queryTokens) {
    const keyTokens = normalizeTokens(memory.key);
    const valueTokens = normalizeTokens(memory.value);
    const tagTokens = Array.isArray(memory.tags) ? memory.tags.flatMap(normalizeTokens) : [];
    const all = [...keyTokens, ...valueTokens, ...tagTokens];
    const overlap = queryTokens.reduce((acc, token) => (all.includes(token) ? acc + 1 : acc), 0);
    const recencyHours = Math.max(1, (Date.now() - new Date(memory.updatedAt || Date.now()).getTime()) / (1000 * 60 * 60));
    const recencyBoost = 1 / recencyHours;
    const keyBoost = queryTokens.some((token) => keyTokens.includes(token)) ? 1 : 0;
    const tagBoost = queryTokens.some((token) => tagTokens.includes(token)) ? 1 : 0;
    return overlap * 2 + keyBoost + tagBoost + recencyBoost;
}
async function retrieveMemories(userId, query, options = {}) {
    const limit = options.limit || 8;
    const memories = await Memory.find({ userId }).sort({ updatedAt: -1 }).limit(100);
    if (!query) {
        return memories.slice(0, limit).map((memory) => ({ memory, relevanceScore: 0 }));
    }
    const queryTokens = normalizeTokens(query);
    return memories
        .map((memory) => ({
        memory,
        relevanceScore: scoreMemory(memory, queryTokens)
    }))
        .sort((a, b) => b.relevanceScore - a.relevanceScore)
        .slice(0, limit);
}
async function getMemoryContext(userId, query = '', options = {}) {
    const scored = await retrieveMemories(userId, query, { limit: options.limit || 8 });
    if (!scored.length) {
        return options.withMetadata ? { text: 'No saved memory yet.', items: [] } : 'No saved memory yet.';
    }
    const text = scored.map((entry) => `${entry.memory.key}: ${entry.memory.value}`).join('\n');
    if (!options.withMetadata)
        return text;
    return {
        text,
        items: scored.map((entry) => ({
            id: String(entry.memory._id),
            key: entry.memory.key,
            value: entry.memory.value,
            tags: entry.memory.tags,
            relevanceScore: Number(entry.relevanceScore.toFixed(4))
        }))
    };
}
function buildPlannerPrompt({ history, userMessage, memory }) {
    const policy = getPolicy();
    const toolNames = policy.allowedTools.join('|');
    return `
You are Nova OS Agent planner.
- Understand the intent and decide whether to answer directly or call exactly one safe tool.
- Keep reasoning private. Return JSON only.

Return one of:
1) {"mode":"response","response":"text to user","steps":["short step 1","short step 2"]}
2) {"mode":"tool","tool":"${toolNames}","args":{"key":"value"},"steps":["short step 1","short step 2"]}

Sensitive tools (${policy.sensitiveToolsRequireConfirmation.join(', ')}) require args.confirmed=true.

Known user memory:
${memory}

Conversation history:
${history}

User request:
${userMessage}
`;
}
function safeJsonParse(text) {
    try {
        return JSON.parse(text);
    }
    catch (error) {
        return null;
    }
}
function parsePlannerOutput(text) {
    const parsed = safeJsonParse(text);
    if (!parsed || typeof parsed !== 'object') {
        return {
            mode: 'response',
            response: String(text || '').trim() || 'I can help with that. Could you rephrase?',
            steps: []
        };
    }
    const mode = parsed.mode === 'tool' ? 'tool' : 'response';
    if (mode === 'tool') {
        if (typeof parsed.tool !== 'string' || !getPolicy().allowedTools.includes(parsed.tool)) {
            return {
                mode: 'response',
                response: 'I could not safely execute that tool request.',
                steps: Array.isArray(parsed.steps) ? parsed.steps : []
            };
        }
        return {
            mode: 'tool',
            tool: parsed.tool,
            args: parsed.args && typeof parsed.args === 'object' ? parsed.args : {},
            steps: Array.isArray(parsed.steps) ? parsed.steps : []
        };
    }
    return {
        mode: 'response',
        response: typeof parsed.response === 'string' ? parsed.response : 'I can help with that.',
        steps: Array.isArray(parsed.steps) ? parsed.steps : []
    };
}
function buildAssistantResponse({ plannerResult, toolOutput }) {
    if (plannerResult.mode === 'tool') {
        if (toolOutput)
            return String(toolOutput);
        return 'I could not complete that tool action safely right now.';
    }
    return plannerResult.response || 'I can help with that.';
}
module.exports = {
    parsePlannerOutput,
    buildPlannerPrompt,
    buildAssistantResponse,
    getMemoryContext,
    retrieveMemories,
    parseToolCall: (text) => {
        const result = parsePlannerOutput(text);
        if (result.mode !== 'tool')
            return null;
        return { tool: result.tool, args: result.args };
    },
    buildPrompt: buildPlannerPrompt,
    TOOL_ALLOWLIST: getPolicy().allowedTools
};
