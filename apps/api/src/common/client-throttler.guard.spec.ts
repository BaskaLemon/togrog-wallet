import { trackerFor } from './client-throttler.guard.js';

describe('trackerFor', () => {
  it('counts a signed-in request against its session, without storing the token', () => {
    const key = trackerFor({ ip: '10.0.0.1', headers: { authorization: 'Bearer secret-token' } });
    expect(key).toMatch(/^session:[0-9a-f]{32}$/);
    expect(key).not.toContain('secret-token');
  });

  it('gives two users behind the same proxy separate limits', () => {
    const a = trackerFor({ ip: '76.76.21.1', headers: { authorization: 'Bearer token-a' } });
    const b = trackerFor({ ip: '76.76.21.1', headers: { authorization: 'Bearer token-b' } });
    expect(a).not.toBe(b);
  });

  it('counts a sign-in against the IP and email together, case-insensitively', () => {
    const one = trackerFor({ ip: '76.76.21.1', headers: {}, body: { email: ' Bat@Togrog.mn ' } });
    expect(one).toBe('76.76.21.1|bat@togrog.mn');
    expect(trackerFor({ ip: '76.76.21.1', headers: {}, body: { email: 'saraa@togrog.mn' } })).not.toBe(one);
  });

  it('falls back to the IP', () => {
    expect(trackerFor({ ip: '203.0.113.5', headers: {}, body: undefined })).toBe('203.0.113.5');
    expect(trackerFor({ headers: {} })).toBe('unknown');
  });
});
