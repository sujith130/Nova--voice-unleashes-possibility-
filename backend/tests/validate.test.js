const { validateAuthBody, validateGenerateBody } = require('../middleware/validate');

function mockRes() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    }
  };
}

describe('validateAuthBody', () => {
  it('rejects invalid email', () => {
    const req = { body: { email: 'bad-email', password: 'abc123' }, path: '/api/auth/login' };
    const res = mockRes();
    const next = jest.fn();
    validateAuthBody(req, res, next);
    expect(res.statusCode).toBe(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('accepts valid auth payload', () => {
    const req = { body: { email: 'user@example.com', password: 'abc123' }, path: '/api/auth/login' };
    const res = mockRes();
    const next = jest.fn();
    validateAuthBody(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});

describe('validateGenerateBody', () => {
  it('trims prompt and passes validation', () => {
    const req = { body: { prompt: '  hello nova  ' } };
    const res = mockRes();
    const next = jest.fn();
    validateGenerateBody(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.body.prompt).toBe('hello nova');
  });
});
