const STORAGE_KEY = 'voiceAgentMemory_v1';

export function loadMemory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.warn('loadMemory error', e);
    return [];
  }
}

export function saveMemory(messages) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages || []));
  } catch (e) {
    console.warn('saveMemory error', e);
  }
}

export function clearMemory() {
  localStorage.removeItem(STORAGE_KEY);
}
