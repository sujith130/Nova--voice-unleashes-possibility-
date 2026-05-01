"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs = require('fs');
const path = require('path');
const { runPlaywrightAction } = require('../../automation/playwright-runner');
const { getPolicy, isSensitiveTool } = require('./toolPolicy');
const { sendEmail } = require('./mailer');
function withTimeout(task, timeoutMs) {
    return Promise.race([task, new Promise((_, reject) => setTimeout(() => reject(new Error('Automation action timed out')), timeoutMs))]);
}
async function executeWithRetry(action, options = {}) {
    const timeoutMs = options.timeoutMs || 4000;
    const maxAttempts = options.maxAttempts || 2;
    let lastError = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
            return await withTimeout(executeAutomationAction(action), timeoutMs);
        }
        catch (error) {
            lastError = error;
            if (attempt === maxAttempts)
                break;
        }
    }
    throw lastError || new Error('Automation action failed');
}
function requiresConfirmation(toolName) {
    return isSensitiveTool(toolName);
}
function resolveFromRepoRoot(inputPath) {
    const repoRoot = path.resolve(__dirname, '../..');
    const resolved = path.resolve(repoRoot, String(inputPath || '').replace(/\\/g, '/'));
    if (!resolved.startsWith(repoRoot)) {
        throw new Error('Path is outside of repository allowlist');
    }
    return { repoRoot, resolved };
}
function searchFilesAction(action) {
    const query = String(action.query || '').trim().toLowerCase();
    if (!query)
        throw new Error('query is required for searchFiles');
    const policy = getPolicy();
    const allowlist = Array.isArray(policy.fileSearchAllowlist) ? policy.fileSearchAllowlist : [];
    const maxResults = Number(policy.maxFileSearchResults || 20);
    const collected = [];
    const shouldSkipDir = (dirName) => ['node_modules', '.git', 'build', 'dist'].includes(dirName);
    const walk = (dir) => {
        if (collected.length >= maxResults)
            return;
        let entries = [];
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        }
        catch (error) {
            return;
        }
        for (const entry of entries) {
            if (collected.length >= maxResults)
                break;
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (shouldSkipDir(entry.name))
                    continue;
                walk(full);
                continue;
            }
            const name = entry.name.toLowerCase();
            if (name.includes(query)) {
                collected.push(path.relative(path.resolve(__dirname, '../..'), full).replace(/\\/g, '/'));
            }
        }
    };
    for (const relDir of allowlist) {
        const { resolved } = resolveFromRepoRoot(relDir);
        walk(resolved);
    }
    return {
        action: 'searchFiles',
        query,
        matches: collected
    };
}
function summarizePdfAction(action) {
    const inputPath = String(action.filePath || '').trim();
    if (!inputPath)
        throw new Error('filePath is required for summarizePdf');
    if (!inputPath.toLowerCase().endsWith('.pdf'))
        throw new Error('summarizePdf only accepts .pdf files');
    const { resolved } = resolveFromRepoRoot(inputPath);
    const bytes = fs.readFileSync(resolved);
    const preview = bytes.toString('utf8', 0, Math.min(bytes.length, 2000)).replace(/\s+/g, ' ').trim();
    const summary = preview
        ? `PDF loaded (${bytes.length} bytes). Preview: ${preview.slice(0, 280)}`
        : `PDF loaded (${bytes.length} bytes). No readable text preview available.`;
    return {
        action: 'summarizePdf',
        filePath: inputPath.replace(/\\/g, '/'),
        summary
    };
}
async function sendEmailAction(action) {
    const to = String(action.to || '').trim();
    const subject = String(action.subject || '').trim();
    const body = String(action.body || '').trim();
    if (!to || !subject || !body)
        throw new Error('sendEmail requires to, subject, and body');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to))
        throw new Error('sendEmail requires a valid email address');
    const providerResult = await sendEmail({ to, subject, text: body });
    return {
        action: 'sendEmail',
        status: providerResult.mode === 'smtp' ? 'sent' : 'queued_simulation',
        provider: providerResult.mode,
        to,
        subject,
        providerResult
    };
}
async function executeAutomationAction(action) {
    const type = String(action?.type || '');
    if (type === 'searchFiles')
        return searchFilesAction(action);
    if (type === 'summarizePdf')
        return summarizePdfAction(action);
    if (type === 'sendEmail')
        return sendEmailAction(action);
    return runPlaywrightAction(action);
}
module.exports = { executeWithRetry, requiresConfirmation, executeAutomationAction };
