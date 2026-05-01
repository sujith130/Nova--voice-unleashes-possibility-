jest.mock('../middleware/auth', () => ({
  authenticateToken: (req, res, next) => {
    req.user = { id: 'user-1', email: 'user@example.com', role: 'user' };
    next();
  }
}));

const mockUser = {
  id: 'user-1',
  email: 'user@example.com',
  name: 'User',
  role: 'user',
  authProvider: 'local',
  refreshToken: null,
  save: jest.fn(async () => undefined),
  publicProfile: () => ({ id: 'user-1', email: 'user@example.com', name: 'User', role: 'user' }),
  generateToken: () => 'token-123',
  generateRefreshToken: () => 'refresh-123',
  validatePassword: jest.fn(async () => true)
};

jest.mock('../models/User', () => ({
  findOne: jest.fn(async () => null),
  findByEmail: jest.fn(async () => null),
  create: jest.fn(async () => mockUser),
  findById: jest.fn(async () => mockUser),
  find: jest.fn(() => ({ sort: () => ({ limit: async () => [mockUser] }) }))
}));

jest.mock('../services/oauth', () => ({
  verifyGoogleIdToken: jest.fn(async () => ({
    email: 'google-user@example.com',
    name: 'Google User',
    sub: 'google-sub-1'
  }))
}));

jest.mock('../models/Chat', () => ({
  find: jest.fn(() => ({ sort: () => ({ limit: async () => [] }) })),
  findOne: jest.fn(async () => null),
  create: jest.fn(async () => ({ id: 'chat-1', messages: [], save: async () => undefined }))
}));

jest.mock('../models/Task', () => ({
  find: jest.fn(() => ({ sort: () => ({ limit: async () => [] }) })),
  create: jest.fn(async () => ({ id: 'task-1', title: 'Task', status: 'pending' })),
  findOneAndUpdate: jest.fn(async () => null)
}));

const mockMemories = [
  {
    _id: 'm-1',
    key: 'studyFocus',
    value: 'Prefer morning sessions',
    tags: ['study'],
    updatedAt: new Date().toISOString()
  }
];

jest.mock('../models/Memory', () => ({
  find: jest.fn(() => ({
    sort: () => ({
      limit: async () => mockMemories
    })
  })),
  findOneAndUpdate: jest.fn(async () => ({
    _id: 'm-2',
    key: 'focus',
    value: 'deep work',
    tags: []
  }))
}));

const request = require('supertest');
const { createApp } = require('../index');

describe('API integration safety and retrieval', () => {
  it('rejects auth refresh without token', async () => {
    const res = await request(createApp()).post('/api/auth/refresh').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/refreshToken required/i);
  });

  it('returns memory query relevance payload', async () => {
    const res = await request(createApp()).get('/api/memory?query=study');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.memories)).toBe(true);
    expect(res.body.memories[0]).toHaveProperty('relevanceScore');
    expect(res.body.query).toBe('study');
  });

  it('rejects invalid task status updates', async () => {
    const res = await request(createApp()).patch('/api/tasks/t-1').send({ status: 'done' });
    expect(res.status).toBe(400);
  });

  it('requires confirmation for sensitive automation actions', async () => {
    const res = await request(createApp()).post('/api/automation/execute').send({
      type: 'openWebsite',
      url: 'https://example.com',
      confirmed: false
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/confirmation required/i);
  });

  it('creates or logs in user via google oauth token', async () => {
    const res = await request(createApp()).post('/api/auth/google').send({ idToken: 'token-from-google' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('refreshToken');
  });

  it('blocks non-admin users from admin route', async () => {
    const res = await request(createApp()).get('/api/admin/users');
    expect(res.status).toBe(403);
  });
});
