const request = require('supertest');
const { createApp } = require('../backend/index');

describe('health endpoint', () => {
  it('returns ok payload', async () => {
    const res = await request(createApp()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
