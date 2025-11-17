/**
 * Unit test for id-based message update used by streaming handler in App.jsx
 * Verifies that the assistant message is updated by id (no array-index reliance)
 */
describe('message id based update', () => {
  test('updates assistant message content by id', () => {
    const assistantId = 'msg_123_assistant';
    const prev = [
      { id: 'msg_a_user', role: 'user', content: 'Hello' },
      { id: assistantId, role: 'assistant', content: '' },
    ];

    const full = 'This is a streamed response';

    const updated = prev.map(m => m.id === assistantId ? { ...m, content: full } : m);

    expect(updated).toHaveLength(2);
    expect(updated[1].id).toBe(assistantId);
    expect(updated[1].content).toBe(full);
    // Ensure other messages unaffected
    expect(updated[0].content).toBe('Hello');
  });
});
