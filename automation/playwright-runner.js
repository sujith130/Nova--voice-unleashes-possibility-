const fs = require('fs');
const path = require('path');

function loadChromium() {
  try {
    return require('playwright').chromium;
  } catch (error) {
    try {
      return require(path.join(__dirname, '../backend/node_modules/playwright')).chromium;
    } catch (nestedError) {
      return null;
    }
  }
}

function loadAllowlistedActions() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'tool-allowlist.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.allowedTools) ? parsed.allowedTools : ['openWebsite', 'extractText'];
  } catch (error) {
    return ['openWebsite', 'extractText'];
  }
}

async function runPlaywrightAction(action) {
  const allowlisted = loadAllowlistedActions();
  if (!allowlisted.includes(action?.type)) {
    throw new Error('Action not allowlisted');
  }
  if (action.type === 'openWebsite') {
    const url = typeof action.url === 'string' ? action.url : '';
    if (!/^https?:\/\/[^\s]+$/i.test(url)) {
      throw new Error('Valid http/https url is required for openWebsite');
    }
    const runReal = String(process.env.PLAYWRIGHT_REAL || 'true') === 'true';
    if (!runReal) {
      return `Opened website (simulated): ${url}`;
    }

    const chromium = loadChromium();
    if (!chromium) {
      return `Opened website (simulated: playwright unavailable): ${url}`;
    }

    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 12000 });
      const title = await page.title();
      return {
        action: 'openWebsite',
        url,
        title: title || 'Untitled page'
      };
    } finally {
      await browser.close();
    }
  }
  return `Simulated automation action: ${action.type}`;
}

module.exports = { runPlaywrightAction };
