const request = require('supertest');
const { createApp } = require('../index');

describe('GET /health', () => {
  it('responds with ok', async () => {
    const response = await request(createApp()).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
  });
});
