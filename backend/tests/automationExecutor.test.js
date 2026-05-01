const { executeWithRetry, requiresConfirmation } = require('../services/automationExecutor');

describe('automation executor', () => {
  it('marks sensitive tools for confirmation', () => {
    expect(requiresConfirmation('openWebsite')).toBe(true);
    expect(requiresConfirmation('sendEmail')).toBe(true);
    expect(requiresConfirmation('extractText')).toBe(false);
  });

  it('fails for invalid openWebsite url', async () => {
    await expect(
      executeWithRetry({ type: 'openWebsite', url: 'javascript:alert(1)' }, { timeoutMs: 1000, maxAttempts: 1 })
    ).rejects.toThrow('Valid http/https url is required');
  });

  it('validates sendEmail payload', async () => {
    await expect(
      executeWithRetry(
        { type: 'sendEmail', to: 'not-an-email', subject: 'Hello', body: 'World' },
        { timeoutMs: 1000, maxAttempts: 1 }
      )
    ).rejects.toThrow('sendEmail requires a valid email address');
  });
});
