"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const Task = require('../models/Task');
const { executeWithRetry, requiresConfirmation } = require('./automationExecutor');
const { isAllowedTool } = require('./toolPolicy');
function formatToolResult(tool, payload) {
    return JSON.stringify({
        tool,
        ok: true,
        result: payload
    });
}
async function runTool(toolCall, userId) {
    const { tool, args = {} } = toolCall;
    if (!isAllowedTool(tool))
        throw new Error('Tool not allowed');
    if (tool === 'getTime')
        return formatToolResult(tool, { value: new Date().toLocaleTimeString() });
    if (tool === 'getDate')
        return formatToolResult(tool, { value: new Date().toLocaleDateString() });
    if (tool === 'getWeather') {
        const city = typeof args.city === 'string' ? args.city : 'Hyderabad';
        return formatToolResult(tool, { message: `Weather lookup requested for ${city}.`, city });
    }
    if (tool === 'createTask') {
        const title = typeof args.title === 'string' ? args.title : 'Untitled task';
        const task = await Task.create({
            userId,
            title,
            description: typeof args.description === 'string' ? args.description : ''
        });
        return formatToolResult(tool, {
            message: `Task created: ${task.title}`,
            task: { id: task.id, title: task.title, status: task.status }
        });
    }
    if (tool === 'createReminder') {
        const title = typeof args.title === 'string' ? args.title : 'Untitled reminder';
        const dueAt = args.dueAt ? new Date(args.dueAt) : null;
        const task = await Task.create({
            userId,
            title,
            description: typeof args.note === 'string' ? args.note : '',
            status: 'pending',
            dueAt: dueAt instanceof Date && !Number.isNaN(dueAt.valueOf()) ? dueAt : null,
            metadata: { kind: 'reminder' }
        });
        return formatToolResult(tool, {
            message: `Reminder created: ${task.title}`,
            reminder: { id: task.id, title: task.title, dueAt: task.dueAt }
        });
    }
    if (tool === 'openWebsite' || tool === 'sendEmail' || tool === 'searchFiles' || tool === 'summarizePdf') {
        if (requiresConfirmation(tool) && !args.confirmed) {
            return JSON.stringify({
                tool,
                ok: false,
                error: `Confirmation required for ${tool}. Re-run with {"confirmed": true}.`
            });
        }
        const actionPayload = {
            type: tool,
            ...args,
            userId: String(userId)
        };
        if (tool === 'openWebsite') {
            actionPayload.url = typeof args.url === 'string' ? args.url : 'https://example.com';
        }
        const result = await executeWithRetry(actionPayload, {
            timeoutMs: 5000,
            maxAttempts: 3
        });
        return formatToolResult(tool, result);
    }
    throw new Error('Tool not allowed');
}
module.exports = { runTool };
